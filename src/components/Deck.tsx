import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { api } from '../lib/api';
import { friendly, isGuestLimit } from '../lib/errors';
import { ago, applyVote, catLabel, inr } from '../lib/format';
import { useT, type Key } from '../lib/i18n';
import { splitByInterest } from '../lib/interests';
import { photoUrl } from '../lib/photo';
import { byScore, trendScore } from '../lib/rank';
import { REASONS, type VoteReason } from '../lib/reasons';
import { openLogin } from '../lib/session';
import { M, R, T } from '../lib/theme';
import { track, trackOnce } from '../lib/track';
import type { FeedItem, Outcome, Verdict } from '../lib/types';
import { DecideCard } from './FeedNudges';
import { Check, CirclePlus, Undo2, X } from './Icon';
import { ReasonBtn } from './RequestCard';
import { cardStyle, SwipeCard, useJustDragged, type SwipeControl, type SwipeSide } from './SwipeCard';
import { Button } from './ui';

/**
 * The home screen's deck (1 Dec: Arpit dropped the scrolling feed for it). The open requests you haven't
 * voted on, one card at a time, your interests first. Swipe right = Buy it (Le le), left = Skip it (Rehne
 * de); the card then waits, tinted, while a sheet asks why, so every vote still has a reason, and the item
 * stays in view. After the third card: "Your turn: what are you about to buy?". For the person who posted,
 * "Did you buy it?" comes first. The round buttons do the same as swiping.
 */
type Slot = { kind: 'arzi'; r: FeedItem } | { kind: 'turn' };
const TURN_AFTER = 3;
const PEEK = 14; // how much of the next card shows under this one

export function Deck({
  rows,
  version,
  picked,
  meId,
  guestOut,
  onVoted,
  decide,
  onDecide,
}: {
  /** Open requests (not your own). The deck is dealt again when `version` changes. */
  rows: FeedItem[] | null;
  version: number;
  picked: string[];
  meId?: string;
  /** A guest with no free votes left: the reason opens sign-in instead. */
  guestOut: boolean;
  onVoted: (r: FeedItem, v: Verdict) => void;
  decide?: FeedItem;
  onDecide: (r: FeedItem, o: Outcome | null) => void;
}) {
  const { t } = useT();
  const { width, height } = useWindowDimensions();
  const far = Math.min(width, 520) / 3;
  const cardH = Math.round(Math.max(380, Math.min(520, height - 370)));
  const [deck, setDeck] = useState<Slot[] | null>(null);
  const [at, setAt] = useState(0);
  const [deal, setDeal] = useState(0); // each new deal starts its cards fresh
  const [pending, setPending] = useState<SwipeSide | null>(null); // swiped, waiting for the reason
  const [result, setResult] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [item, setItem] = useState('');
  const busy = useRef(false);
  const answer = useRef<Outcome | null>(null);
  const ctl = useRef<SwipeControl | null>(null);
  const dragX = useRef(new Animated.Value(0)).current;

  // Dealt on each load, but a reload that brings nothing new (coming back from an arzi, say) leaves the
  // deck where it was, and never deals while a reason is being picked.
  const now = useRef({ deck, at, pending });
  now.current = { deck, at, pending };
  useEffect(() => {
    if (!rows) return;
    const t0 = Date.now();
    const score = new Map(rows.map((r) => [r.id, trendScore(r, t0)]));
    const todo = rows.filter((r) => !r.my_vote && !r.hidden && r.user_id !== meId && Date.parse(r.closes_at) > t0);
    const [mine, rest] = splitByInterest(byScore(todo, score), picked);
    const fresh = [...mine, ...rest];
    const cur = now.current;
    const waiting = cur.deck?.slice(cur.at).flatMap((x) => (x.kind === 'arzi' ? [x.r.id] : []));
    const same = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
    if (cur.pending || (waiting && same(waiting, fresh.map((r) => r.id)))) return;
    const cards: Slot[] = fresh.map((r) => ({ kind: 'arzi', r }));
    cards.splice(Math.min(TURN_AFTER, cards.length), 0, { kind: 'turn' });
    setDeck(cards);
    setDeal((n) => n + 1);
    setAt(0);
    setPending(null);
    trackOnce('feed_seen:deck', 'feed_seen', { tab: 'deck', items: todo.length });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  const slot = deck?.[at];
  const left = deck ? deck.slice(at).filter((x) => x.kind === 'arzi').length : 0;
  const next = () => {
    setPending(null);
    setAt((n) => n + 1);
  };

  const onSwipe = (side: SwipeSide) => {
    setErr(null);
    if (slot?.kind === 'turn') {
      track('nudge_ask', { action: 'not_now', via: 'deck' });
      return next();
    }
    setResult(null);
    track('vote_open', { side: side === 'right' ? 'yes' : 'no', via: 'deck' });
    setPending(side);
  };

  const undo = () => {
    setPending(null);
    ctl.current?.back();
  };

  const vote = async (r: FeedItem, side: SwipeSide, reason: VoteReason) => {
    if (busy.current) return;
    const v: Verdict = side === 'right' ? 'approve' : 'reject';
    if (guestOut) {
      undo();
      return openLogin();
    }
    busy.current = true;
    try {
      await api.vote(r.id, v, reason);
      // The split, now that they've voted (a logged-out preview has none to show yet).
      if (!r.preview) {
        const a = applyVote(r, v);
        const yes = a.approve_count + (a.demo_approve ?? 0);
        const no = a.reject_count + (a.demo_reject ?? 0);
        const pct = Math.round((100 * (v === 'approve' ? yes : no)) / Math.max(1, yes + no));
        setResult(t('deck.result', { pct, side: t(v === 'approve' ? 'card.yes' : 'card.no') }));
      }
      onVoted(r, v);
      ctl.current?.fly(side);
    } catch (e) {
      setErr(friendly(e, t));
      undo();
      if (isGuestLimit(e)) openLogin();
    } finally {
      busy.current = false;
    }
  };

  const ask = () => {
    track('nudge_ask', { action: 'ask', via: 'deck' });
    next();
    router.push({ pathname: '/new', params: item.trim() ? { item: item.trim() } : {} });
  };

  // The card waiting underneath grows into place as the top one leaves.
  const behind: Slot | undefined = decide ? slot : deck?.[at + 1];
  const doneBehind = !decide && !!slot && !behind;
  const ghostScale = dragX.interpolate({ inputRange: [-far, 0, far], outputRange: [1, 0.95, 1], extrapolate: 'clamp' });
  const ghostY = dragX.interpolate({ inputRange: [-far, 0, far], outputRange: [0, PEEK + cardH * 0.025, 0], extrapolate: 'clamp' });

  let top: React.ReactNode;
  if (deck === null) top = <View style={[cardStyle, s.loading, { height: cardH }]} />;
  else if (decide)
    top = (
      <SwipeCard
        key={`decide-${decide.id}`}
        height={cardH}
        labels={false}
        dragX={dragX}
        ctl={ctl}
        onSwipe={() => {
          onDecide(decide, answer.current);
          answer.current = null;
        }}
      >
        <View style={s.pad}>
          <DecideCard
            r={decide}
            onAnswer={(o) => {
              answer.current = o;
              if (o) ctl.current?.fly(o === 'bought' ? 'left' : 'right');
              else ctl.current?.fly('left');
            }}
          />
        </View>
      </SwipeCard>
    );
  else if (!slot) top = <Done height={cardH} />;
  else
    top = (
      <SwipeCard
        key={`${deal}-${at}`}
        height={cardH}
        hold={slot.kind === 'arzi'}
        held={pending}
        labels={slot.kind === 'arzi'}
        dragX={dragX}
        ctl={ctl}
        onSwipe={onSwipe}
        onGone={next}
        testID={slot.kind === 'arzi' ? 'deck-card' : 'deck-turn'}
        sheet={
          pending && slot.kind === 'arzi' ? (
            <Sheet side={pending} onPick={(code) => vote(slot.r, pending, code)} onUndo={undo} />
          ) : null
        }
      >
        {slot.kind === 'turn' ? <Turn item={item} setItem={setItem} /> : pending ? <Compact r={slot.r} /> : <Face r={slot.r} open />}
      </SwipeCard>
    );

  return (
    <View style={s.wrap}>
      <Text style={result ? s.result : s.hint} testID="deck-note" numberOfLines={2}>
        {result ?? (slot?.kind === 'arzi' && !decide ? t('deck.hint') : ' ')}
      </Text>
      {err ? <Text style={s.err}>{err}</Text> : null}

      <View style={{ height: cardH + PEEK }}>
        {behind || doneBehind ? (
          <Animated.View
            pointerEvents="none"
            style={[cardStyle, s.abs, { height: cardH, transform: [{ translateY: ghostY }, { scale: ghostScale }] }]}
          >
            {!behind ? <Done height={cardH} bare /> : behind.kind === 'turn' ? <Turn item={item} /> : <Face r={behind.r} />}
          </Animated.View>
        ) : null}
        <View style={s.abs} pointerEvents="box-none">
          {top}
        </View>
      </View>

      {slot && !decide && !pending ? (
        slot.kind === 'arzi' ? (
          <View style={s.btns}>
            <Round side="left" dragX={dragX} far={far} onPress={() => ctl.current?.swipe('left')} />
            <Text style={s.count}>{t('deck.left', { n: left })}</Text>
            <Round side="right" dragX={dragX} far={far} onPress={() => ctl.current?.swipe('right')} />
          </View>
        ) : (
          <View style={s.pair}>
            <Button label={t('nudge.notNow')} variant="outlined" size="lg" onPress={() => ctl.current?.swipe('left')} style={{ flex: 1 }} testID="deck-later" />
            <Button label={t('nudge.askMine')} icon={CirclePlus} size="lg" onPress={ask} style={{ flex: 1 }} testID="deck-ask" />
          </View>
        )
      ) : null}
    </View>
  );
}

/** Each category's colour, for the top of its cards: light, with text dark enough to read. */
const TINT: Record<string, { bg: string; fg: string }> = {
  Gadgets: { bg: '#DCE6FF', fg: '#1B3A7A' },
  Fashion: { bg: '#FFDDEA', fg: '#7A1F47' },
  Khana: { bg: '#FFE6BF', fg: '#663A00' },
  Beauty: { bg: '#F8DDF4', fg: '#661C5E' },
  Ghar: { bg: '#CFEFE8', fg: '#0E4D43' },
  Travel: { bg: '#D3ECFA', fg: '#0C4767' },
  Fun: { bg: '#E5DFFF', fg: '#3E2A8A' },
  Health: { bg: '#DCF2D3', fg: '#235112' },
  Other: { bg: '#F1DFD9', fg: '#3A2B25' },
};
const tintOf = (c: string) => TINT[c] ?? TINT.Other;

function usePhoto(r: FeedItem) {
  const [broken, setBroken] = useState(false);
  return { photo: broken ? null : photoUrl(r.photo), broken: () => setBroken(true) };
}

/** A request, as big as the card: photo (or its category's colour with the price), what, why. */
function Face({ r, open }: { r: FeedItem; open?: boolean }) {
  const { t } = useT();
  const { photo, broken } = usePhoto(r);
  const tint = tintOf(r.category);
  const justDragged = useJustDragged();
  return (
    <Pressable
      style={{ flex: 1 }}
      onPress={open ? () => !justDragged() && router.push(`/request/${r.id}`) : undefined}
      disabled={!open}
      accessibilityHint={open ? t('deck.open') : undefined}
    >
      {photo ? (
        <View style={s.hero}>
          <Image
            source={{ uri: photo }}
            style={{ width: '100%', height: '100%' }}
            resizeMode="contain"
            onError={broken}
            accessibilityLabel={t('card.photo', { item: r.item })}
          />
        </View>
      ) : (
        <View style={[s.band, { backgroundColor: tint.bg }]}>
          <Text style={[s.bandCat, { color: tint.fg }]}>
            {catLabel(r.category, t)} · {ago(r.created_at, t)}
          </Text>
          <Text style={[s.bandPrice, { color: tint.fg }]}>{inr(r.price_inr)}</Text>
        </View>
      )}
      <View style={s.body}>
        {photo ? (
          <Text style={s.meta}>
            {catLabel(r.category, t)} · {ago(r.created_at, t)}
          </Text>
        ) : null}
        <Text style={s.item} numberOfLines={3}>
          {r.item}
        </Text>
        {photo ? <Text style={s.price}>{inr(r.price_inr)}</Text> : null}
        <View style={[s.quote, { borderLeftColor: tint.fg }]}>
          <Text style={s.reason} numberOfLines={photo ? 3 : 6}>
            {r.reason}
          </Text>
        </View>
        {r.alternative ? (
          <Text style={s.alt} numberOfLines={2}>
            {t('deck.alt', { alt: r.alternative })}
          </Text>
        ) : null}
        <Text style={s.by} numberOfLines={1}>
          {r.handle}
          {r.comment_count > 0 ? ` · ${t('card.comments', { n: r.comment_count })}` : ''}
          {open ? ` · ${t('deck.open')}` : ''}
        </Text>
      </View>
    </Pressable>
  );
}

/** The same request, smaller, above the reason sheet: still all there to judge by. */
function Compact({ r }: { r: FeedItem }) {
  const { t } = useT();
  const { photo, broken } = usePhoto(r);
  const tint = tintOf(r.category);
  return (
    <View style={{ flex: 1 }}>
      <View style={[s.cTop, { backgroundColor: tint.bg }]}>
        {photo ? (
          <View style={s.thumb}>
            <Image source={{ uri: photo }} style={{ width: '100%', height: '100%' }} resizeMode="contain" onError={broken} />
          </View>
        ) : null}
        <View style={{ flex: 1 }}>
          <Text style={[s.cItem, { color: tint.fg }]} numberOfLines={2}>
            {r.item}
          </Text>
          <Text style={[s.cPrice, { color: tint.fg }]}>{inr(r.price_inr)}</Text>
        </View>
      </View>
      <View style={s.cBody}>
        <Text style={s.meta} numberOfLines={1}>
          {catLabel(r.category, t)} · {ago(r.created_at, t)} · {r.handle}
        </Text>
        <Text style={s.cReason} numberOfLines={3}>
          {r.reason}
        </Text>
        {r.alternative ? (
          <Text style={s.alt} numberOfLines={2}>
            {t('deck.alt', { alt: r.alternative })}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** "Why buy it?" / "Why skip it?": slides up over the bottom of the card, in that side's colour. */
function Sheet({ side, onPick, onUndo }: { side: SwipeSide; onPick: (code: VoteReason) => void; onUndo: () => void }) {
  const { t } = useT();
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 220, useNativeDriver: false }).start();
  }, [a]);
  const yes = side === 'right';
  const fg = yes ? M.onYesContainer : M.onNoContainer;
  return (
    <Animated.View
      testID="deck-why"
      style={[
        s.sheet,
        { backgroundColor: yes ? M.yesContainer : M.noContainer, opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [90, 0] }) }] },
      ]}
    >
      <Text style={[s.sheetT, { color: fg }]}>{t(yes ? 'reason.whyYes' : 'reason.whyNo')}</Text>
      <View style={s.grid}>
        {REASONS[yes ? 'approve' : 'reject'].map((code) => (
          <View key={code} style={s.cell}>
            <ReasonBtn
              label={t(`reason.${code}` as Key)}
              c={{ bg: M.surfaceContainerLowest, fg, solid: yes ? M.yes : M.no }}
              onPress={() => onPick(code)}
              testID={`reason-${code}`}
            />
          </View>
        ))}
      </View>
      <Button label={t('deck.undo')} icon={Undo2} variant="text" colors={{ bg: 'transparent', fg }} onPress={onUndo} testID="deck-undo" />
    </Animated.View>
  );
}

/** "Your turn": what are you about to buy? Typed here, carried into the New request form. */
function Turn({ item, setItem }: { item: string; setItem?: (v: string) => void }) {
  const { t } = useT();
  return (
    <View style={[s.pad, { backgroundColor: M.primaryContainer }]}>
      <Text style={s.turnT}>{t('deck.turnTitle')}</Text>
      <Text style={s.turnSub}>{t('deck.turnSub')}</Text>
      <TextInput
        value={item}
        onChangeText={setItem}
        editable={!!setItem}
        placeholder={t('new.itemPh')}
        placeholderTextColor={M.onSurfaceVariant}
        maxLength={80}
        style={s.input}
        testID={setItem ? 'deck-turn-input' : undefined}
      />
    </View>
  );
}

/** Nothing left to vote on: post your own. What happened to the rest is listed below. */
function Done({ height, bare }: { height: number; bare?: boolean }) {
  const { t } = useT();
  const inner = (
    <View style={s.pad}>
      <Text style={s.doneT}>{t('deck.doneTitle')}</Text>
      <Text style={s.doneSub}>{t('deck.doneSub')}</Text>
      <Button label={t('save.post')} icon={CirclePlus} size="lg" block onPress={() => router.push('/new')} testID={bare ? undefined : 'deck-post'} />
    </View>
  );
  return bare ? inner : <View style={[cardStyle, { height }]} testID="deck-done">{inner}</View>;
}

/** Skip it / Buy it: grows as the card is dragged its way, the other one fades. */
function Round({ side, dragX, far, onPress }: { side: SwipeSide; dragX: Animated.Value; far: number; onPress: () => void }) {
  const { t } = useT();
  const yes = side === 'right';
  const clamp = 'clamp' as const;
  const scale = dragX.interpolate(yes ? { inputRange: [0, far], outputRange: [1, 1.2], extrapolate: clamp } : { inputRange: [-far, 0], outputRange: [1.2, 1], extrapolate: clamp });
  const opacity = dragX.interpolate(yes ? { inputRange: [-far, 0], outputRange: [0.3, 1], extrapolate: clamp } : { inputRange: [0, far], outputRange: [1, 0.3], extrapolate: clamp });
  const label = t(yes ? 'card.yes' : 'card.no');
  const I = yes ? Check : X;
  return (
    <Animated.View style={[s.roundWrap, { opacity, transform: [{ scale }] }]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        testID={yes ? 'deck-yes' : 'deck-no'}
        style={({ pressed }) => [s.round, { backgroundColor: yes ? M.yes : M.no, transform: [{ scale: pressed ? 0.92 : 1 }] }]}
      >
        <I size={30} color="#FFFFFF" strokeWidth={3} />
      </Pressable>
      <Text style={[s.roundT, { color: yes ? M.yes : M.no }]}>{label}</Text>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 12 },
  hint: { ...T.bodySmall, color: M.onSurfaceVariant, textAlign: 'center' },
  result: { ...T.labelLarge, color: M.onSurface, textAlign: 'center' },
  err: { ...T.body, color: M.no, textAlign: 'center' },
  abs: { position: 'absolute', top: 0, left: 0, right: 0 },
  loading: { backgroundColor: M.surfaceContainerLow },
  pad: { flex: 1, padding: 24, justifyContent: 'center', gap: 12 },
  hero: { height: 200, backgroundColor: '#FFFFFF', padding: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: M.outlineVariant },
  band: { paddingHorizontal: 22, paddingTop: 20, paddingBottom: 18, gap: 4 },
  bandCat: { ...T.labelLarge },
  bandPrice: { ...T.display, fontSize: 38, lineHeight: 46, fontWeight: '800' },
  body: { flex: 1, paddingHorizontal: 22, paddingTop: 16, paddingBottom: 18, gap: 10 },
  meta: { ...T.bodySmall, color: M.onSurfaceVariant },
  item: { ...T.headline, color: M.onSurface },
  price: { ...T.headline, fontWeight: '800', color: M.primary, marginTop: -6 },
  quote: { borderLeftWidth: 3, paddingLeft: 12 },
  reason: { ...T.bodyLarge, color: M.onSurface },
  alt: { ...T.body, color: M.onSurfaceVariant, backgroundColor: M.surfaceContainerLow, borderRadius: R.md, paddingHorizontal: 12, paddingVertical: 8, overflow: 'hidden' },
  by: { ...T.labelMedium, color: M.onSurfaceVariant, marginTop: 'auto' },
  cTop: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 14 },
  thumb: { width: 64, height: 64, borderRadius: R.md, backgroundColor: '#FFFFFF', padding: 4, overflow: 'hidden' },
  cItem: { ...T.titleMedium },
  cPrice: { ...T.titleLarge, fontWeight: '800' },
  cBody: { paddingHorizontal: 18, paddingTop: 10, gap: 6 },
  cReason: { ...T.body, color: M.onSurface },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 6, gap: 10, borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl },
  sheetT: { ...T.titleLarge, fontWeight: '800', paddingHorizontal: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { width: '48%', flexGrow: 1 },
  btns: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 28 },
  pair: { flexDirection: 'row', gap: 12 },
  count: { ...T.labelLarge, color: M.onSurfaceVariant },
  roundWrap: { alignItems: 'center', gap: 6 },
  round: { width: 66, height: 66, borderRadius: R.full, alignItems: 'center', justifyContent: 'center' },
  roundT: { ...T.labelLarge, fontWeight: '700' },
  doneT: { ...T.headline, color: M.onSurface, textAlign: 'center' },
  doneSub: { ...T.body, color: M.onSurfaceVariant, textAlign: 'center', marginBottom: 8 },
  turnT: { ...T.headline, fontSize: 28, lineHeight: 36, color: M.onPrimaryContainer },
  turnSub: { ...T.bodyLarge, color: M.onPrimaryContainer },
  input: { ...T.bodyLarge, color: M.onSurface, borderWidth: 1, borderColor: M.outline, borderRadius: R.md, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: M.surfaceContainerLowest },
});
