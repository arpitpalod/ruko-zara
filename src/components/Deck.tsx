import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { api } from '../lib/api';
import { friendly, isGuestLimit } from '../lib/errors';
import { applyVote } from '../lib/format';
import { useT } from '../lib/i18n';
import { splitByInterest } from '../lib/interests';
import { byScore, trendScore } from '../lib/rank';
import type { VoteReason } from '../lib/reasons';
import { openLogin } from '../lib/session';
import { M, T } from '../lib/theme';
import { track, trackOnce } from '../lib/track';
import type { Comment, FeedItem, Outcome, Verdict } from '../lib/types';
import { ArziCompact, ArziView } from './ArziView';
import { DecideCard } from './FeedNudges';
import { CirclePlus } from './Icon';
import { cardStyle, SwipeCard, type SwipeControl, type SwipeSide } from './SwipeCard';
import { Button } from './ui';
import { ReasonSheet, RoundVote } from './VoteControls';

/**
 * Home is this deck (1 Dec: Arpit dropped the scrolling feed for it). The open requests you haven't voted
 * on, one card at a time, your interests first. Each card is a profile you can scroll (like Bumble): the
 * photo or a small category icon, what and how much, why, the cheaper option, the shop, who asked, the
 * latest opinions. Swipe right = Buy it (Le le), left = Skip it (Rehne de); the card then waits while a
 * sheet asks why, so every vote still has a reason. After the third card: "Your turn". For the person who
 * posted, "Did you buy it?" comes first. The card fills the space the phone actually has (measured, not
 * guessed: browsers on iPhone leave much less than the screen) and ✕ / ✓ float on its bottom edge.
 */
type Slot = { kind: 'arzi'; r: FeedItem } | { kind: 'turn' };
const TURN_AFTER = 3;
const PEEK = 12; // how much of the next card shows under this one
const BTN = 64;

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
  /** Open requests (not your own). Dealt again when `version` changes and something new came in. */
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
  const { width } = useWindowDimensions();
  const far = Math.min(width, 520) / 3;
  const [stageH, setStageH] = useState(0);
  const cardH = Math.max(280, stageH - PEEK - BTN / 2 - 6);
  const [deck, setDeck] = useState<Slot[] | null>(null);
  const [at, setAt] = useState(0);
  const [deal, setDeal] = useState(0); // each new deal starts its cards fresh
  const [pending, setPending] = useState<SwipeSide | null>(null); // swiped, waiting for the reason
  const [result, setResult] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [item, setItem] = useState('');
  const [opinions, setOpinions] = useState<{ id: string; list: Comment[] } | null>(null);
  const busy = useRef(false);
  const answer = useRef<Outcome | null>(null);
  const ctl = useRef<SwipeControl | null>(null);
  const dragX = useRef(new Animated.Value(0)).current;

  // A reload that brings nothing new (coming back from an arzi, say) leaves the deck where it was, and it
  // never deals while a reason is being picked.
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

  // The latest two opinions on the card on top.
  const topId = !decide && slot?.kind === 'arzi' ? slot.r.id : null;
  const topComments = slot?.kind === 'arzi' ? slot.r.comment_count : 0;
  useEffect(() => {
    if (!topId || !topComments) return;
    let alive = true;
    api.comments(topId).then(
      (cs) => alive && setOpinions({ id: topId, list: cs.slice(-2).reverse() }),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, [topId, topComments]);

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

  const photoH = Math.round(Math.min(300, cardH * 0.44));
  const open = (id: string) => router.push(`/request/${id}`);

  // The card waiting underneath grows into place as the top one leaves.
  const behind: Slot | undefined = decide ? slot : deck?.[at + 1];
  const doneBehind = !decide && !!slot && !behind;
  const ghostScale = dragX.interpolate({ inputRange: [-far, 0, far], outputRange: [1, 0.95, 1], extrapolate: 'clamp' });
  const ghostShow = dragX.interpolate({ inputRange: [-far, 0, far], outputRange: [1, 0, 1], extrapolate: 'clamp' });
  const ghostY = dragX.interpolate({ inputRange: [-far, 0, far], outputRange: [0, PEEK + cardH * 0.025, 0], extrapolate: 'clamp' });

  let top: React.ReactNode;
  if (deck === null || !stageH) top = <View style={[cardStyle, s.loading, { height: cardH }]} />;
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
              ctl.current?.fly(o === 'skipped' ? 'right' : 'left');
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
        sheet={pending && slot.kind === 'arzi' ? <ReasonSheet floating side={pending} onPick={(code) => vote(slot.r, pending, code)} onUndo={undo} /> : null}
      >
        {slot.kind === 'turn' ? (
          <Turn item={item} setItem={setItem} onAsk={ask} onLater={() => ctl.current?.swipe('left')} />
        ) : pending ? (
          <ArziCompact r={slot.r} />
        ) : (
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: BTN / 2 + 16 }} showsVerticalScrollIndicator={false}>
            <ArziView
              r={slot.r}
              photoH={photoH}
              opinions={opinions?.id === slot.r.id ? opinions.list : null}
              onOpinions={() => open(slot.r.id)}
            />
          </ScrollView>
        )}
      </SwipeCard>
    );

  const showRound = !!slot && !decide && !pending && slot.kind === 'arzi' && !!stageH;
  return (
    <View style={s.wrap}>
      <View style={s.noteRow}>
        <Text style={[result ? s.result : s.hint, { flex: 1 }]} testID="deck-note" numberOfLines={1}>
          {result ?? (slot?.kind === 'arzi' && !decide ? t('deck.hint') : ' ')}
        </Text>
        {left && !decide ? <Text style={s.count}>{t('deck.left', { n: left })}</Text> : null}
      </View>
      {err ? <Text style={s.err}>{err}</Text> : null}

      <View style={{ flex: 1 }} onLayout={(e) => setStageH(Math.round(e.nativeEvent.layout.height))}>
        {stageH && (behind || doneBehind) ? (
          <Animated.View
            pointerEvents="none"
            style={[cardStyle, s.abs, { height: cardH, transform: [{ translateY: ghostY }, { scale: ghostScale }] }]}
          >
            {/* Its content shows only as the top card leaves, so it never shows through around the buttons. */}
            <Animated.View style={{ flex: 1, opacity: ghostShow }}>
              {!behind ? <Done height={cardH} bare /> : behind.kind === 'turn' ? <Turn item={item} /> : <ArziView r={behind.r} photoH={photoH} />}
            </Animated.View>
          </Animated.View>
        ) : null}
        <View style={s.abs} pointerEvents="box-none">
          {top}
        </View>
        {showRound ? (
          <View style={[s.round, { top: cardH - BTN / 2 }]} pointerEvents="box-none">
            <RoundVote side="left" dragX={dragX} far={far} size={BTN} onPress={() => ctl.current?.swipe('left')} testID="deck-no" />
            <RoundVote side="right" dragX={dragX} far={far} size={BTN} onPress={() => ctl.current?.swipe('right')} testID="deck-yes" />
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** "Your turn": what are you about to buy? Typed here, carried into the New request form. */
function Turn({ item, setItem, onAsk, onLater }: { item: string; setItem?: (v: string) => void; onAsk?: () => void; onLater?: () => void }) {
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
      <View style={s.pair}>
        <Button label={t('nudge.notNow')} variant="outlined" size="lg" onPress={onLater ?? (() => {})} style={{ flex: 1 }} testID={onLater ? 'deck-later' : undefined} />
        <Button label={t('nudge.askMine')} icon={CirclePlus} size="lg" onPress={onAsk ?? (() => {})} style={{ flex: 1 }} testID={onAsk ? 'deck-ask' : undefined} />
      </View>
    </View>
  );
}

/** Nothing left to vote on: post your own, or see how the others ended. */
function Done({ height, bare }: { height: number; bare?: boolean }) {
  const { t } = useT();
  const inner = (
    <View style={s.pad}>
      <Text style={s.doneT}>{t('deck.doneTitle')}</Text>
      <Text style={s.doneSub}>{t('deck.doneSub')}</Text>
      <Button label={t('save.post')} icon={CirclePlus} size="lg" block onPress={() => router.push('/new')} testID={bare ? undefined : 'deck-post'} />
      <Button label={t('deck.results')} variant="text" size="lg" block onPress={() => router.push('/mine')} testID={bare ? undefined : 'deck-results'} />
    </View>
  );
  return bare ? inner : <View style={[cardStyle, { height }]} testID="deck-done">{inner}</View>;
}

const s = StyleSheet.create({
  wrap: { flex: 1, gap: 8 },
  hint: { ...T.bodySmall, color: M.onSurfaceVariant },
  result: { ...T.labelLarge, color: M.onSurface },
  err: { ...T.body, color: M.no, textAlign: 'center' },
  abs: { position: 'absolute', top: 0, left: 0, right: 0 },
  loading: { backgroundColor: M.surfaceContainerLow },
  pad: { flex: 1, padding: 24, justifyContent: 'center', gap: 12 },
  round: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 36 },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 },
  count: { ...T.labelMedium, color: M.onSurfaceVariant },
  pair: { flexDirection: 'row', gap: 12, marginTop: 8 },
  doneT: { ...T.headline, color: M.onSurface, textAlign: 'center' },
  doneSub: { ...T.body, color: M.onSurfaceVariant, textAlign: 'center', marginBottom: 8 },
  turnT: { ...T.headline, fontSize: 28, lineHeight: 36, color: M.onPrimaryContainer },
  turnSub: { ...T.bodyLarge, color: M.onPrimaryContainer },
  input: { ...T.bodyLarge, color: M.onSurface, borderWidth: 1, borderColor: M.outline, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: M.surfaceContainerLowest },
});
