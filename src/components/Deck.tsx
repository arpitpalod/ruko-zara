import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { api } from '../lib/api';
import { friendly, isGuestLimit } from '../lib/errors';
import { applyVote } from '../lib/format';
import { useT, type Key } from '../lib/i18n';
import { splitByInterest } from '../lib/interests';
import { byScore, trendScore } from '../lib/rank';
import { REASONS, type VoteReason } from '../lib/reasons';
import { openLogin } from '../lib/session';
import { M, T } from '../lib/theme';
import { takeDeckNote } from '../lib/deckNote';
import { track, trackOnce } from '../lib/track';
import type { Comment, FeedItem, Outcome, Verdict } from '../lib/types';
import { ArziView } from './ArziView';
import { DecideCard } from './FeedNudges';
import { CirclePlus, Undo2, X } from './Icon';
import { cardStyle, SwipeCard, type ReasonMode, type SwipeControl, type SwipeSide } from './SwipeCard';
import { Button } from './ui';
import { RoundVote } from './VoteControls';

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
  reasonMode = 'rail',
  reasonHold = false,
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
  /** How the reasons show during a drag (three tried on dev, 1 Dec). */
  reasonMode?: ReasonMode;
  /** Only a reason the person rested on counts, and the toast after says what was saved (?pick=hold). */
  reasonHold?: boolean;
}) {
  const { t } = useT();
  const { width } = useWindowDimensions();
  const far = Math.min(width, 520) / 3;
  const [stageH, setStageH] = useState(0);
  const cardH = Math.max(280, stageH - PEEK - BTN / 2 - 6);
  const [deck, setDeck] = useState<Slot[] | null>(null);
  const [at, setAt] = useState(0);
  const [deal, setDeal] = useState(0); // each new deal starts its cards fresh
  const [again, setAgain] = useState(0); // a card brought back after a failed vote starts fresh
  // "Why?" after a vote without a reason (a flick or a button): on the next card, never in the way.
  const [ask, setAsk] = useState<{ r: FeedItem; v: Verdict } | null>(null);
  // With reasonHold: "Buy it · Worth the price" and the split, with "Change", for a few seconds.
  const [saved, setSaved] = useState<{ r: FeedItem; v: Verdict; code: VoteReason; split: string | null } | null>(null);
  const noReason = useRef(0);
  const failed = useRef<number | null>(null);
  // Back button (1 Dec, Arpit): the arzi voted on in this deal, latest last. Going back brings the card
  // back showing your vote; swiping it again changes the vote (a vote can't be taken back without a
  // database change, so swiping the same way keeps it, reason included).
  const [history, setHistory] = useState<{ i: number; v: Verdict; reason: VoteReason | null }[]>([]);
  const [revote, setRevote] = useState<{ i: number; v: Verdict; reason: VoteReason | null } | null>(null);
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
  const now = useRef({ deck, at });
  now.current = { deck, at };
  // Back from voting on an arzi page: move past it and say how that vote compares.
  useFocusEffect(
    useCallback(() => {
      const n = takeDeckNote();
      if (!n) return;
      if (n.text) setResult(n.text);
      const cur = now.current;
      const top = cur.deck?.[cur.at];
      if (top?.kind === 'arzi' && top.r.id === n.id) {
        setHistory((h) => [...h, { i: cur.at, v: n.v, reason: n.reason }]);
        setAt(cur.at + 1);
      }
    }, []),
  );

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
    if (waiting && same(waiting, fresh.map((r) => r.id))) return;
    const cards: Slot[] = fresh.map((r) => ({ kind: 'arzi', r }));
    cards.splice(Math.min(TURN_AFTER, cards.length), 0, { kind: 'turn' });
    setDeck(cards);
    setHistory([]);
    setRevote(null);
    setDeal((n) => n + 1);
    setAt(0);
    trackOnce('feed_seen:deck', 'feed_seen', { tab: 'deck', items: todo.length });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  const slot = deck?.[at];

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

  // Move on from card i once it has flown off (unless its vote failed and it's back).
  const gone = (i: number) => {
    if (failed.current === i) return;
    setAt((n) => (n === i ? i + 1 : n));
  };

  const reasonsOf = (v: Verdict) => REASONS[v];
  const labels = {
    right: reasonsOf('approve').map((c) => t(`reason.${c}` as Key)),
    left: reasonsOf('reject').map((c) => t(`reason.${c}` as Key)),
  };

  const onSwipe = (i: number, side: SwipeSide, reason: number | null) => {
    setErr(null);
    setAsk(null);
    setSaved(null);
    failed.current = null;
    const card = deck?.[i];
    if (card?.kind === 'turn') return track('nudge_ask', { action: 'not_now', via: 'deck' });
    if (card?.kind !== 'arzi') return;
    const v: Verdict = side === 'right' ? 'approve' : 'reject';
    track('vote_open', { side: side === 'right' ? 'yes' : 'no', via: 'deck', reason: reason !== null });
    const prev = revote?.i === i ? revote : null;
    setRevote(null);
    const code = reason === null ? (prev && prev.v === v ? prev.reason : null) : reasonsOf(v)[reason];
    vote(i, prev ? { ...card.r, my_vote: prev.v } : card.r, v, code);
  };

  /** Counts at once; the card is already flying. If it fails, the card comes back. */
  const vote = async (i: number, r: FeedItem, v: Verdict, reason: VoteReason | null) => {
    setResult(null);
    try {
      await api.vote(r.id, v, reason ?? undefined);
      setHistory((h) => [...h.filter((x) => x.i !== i), { i, v, reason }]);
      if (reasonHold && reason) setSaved({ r, v, code: reason, split: splitText(r, v) });
      else showSplit(r, v);
      onVoted(r, v);
      // Asked again only on every third vote without a reason (the first one included), so it never nags.
      if (!reason && noReason.current++ % 3 === 0) setAsk({ r, v });
    } catch (e) {
      setErr(friendly(e, t));
      failed.current = i;
      setAt(i);
      setAgain((n) => n + 1);
      if (isGuestLimit(e)) openLogin();
    }
  };

  // The split, now that they've voted (a logged-out preview has none to show yet).
  const splitText = (r: FeedItem, v: Verdict) => {
    if (r.preview) return null;
    const a = applyVote(r, v);
    const yes = a.approve_count + (a.demo_approve ?? 0);
    const no = a.reject_count + (a.demo_reject ?? 0);
    const pct = Math.round((100 * (v === 'approve' ? yes : no)) / Math.max(1, yes + no));
    return t('deck.result', { pct, side: t(v === 'approve' ? 'card.yes' : 'card.no') });
  };
  const showSplit = (r: FeedItem, v: Verdict) => {
    const x = splitText(r, v);
    if (x) setResult(x);
  };

  // The strip: add the reason to the vote already cast, or flip it to the other side.
  const addReason = async (code: VoteReason) => {
    if (!ask) return;
    const { r, v } = ask;
    setAsk(null);
    try {
      await api.vote(r.id, v, code);
      setResult(t('deck.reasonSaved'));
    } catch (e) {
      setErr(friendly(e, t));
    }
  };
  const flip = async () => {
    if (!ask) return;
    const v: Verdict = ask.v === 'approve' ? 'reject' : 'approve';
    const r = ask.r;
    setAsk({ r, v });
    try {
      await api.vote(r.id, v);
      showSplit({ ...r, my_vote: ask.v }, v);
    } catch (e) {
      setErr(friendly(e, t));
    }
  };
  useEffect(() => {
    if (!result) return;
    const id = setTimeout(() => setResult(null), 2500);
    return () => clearTimeout(id);
  }, [result]);
  useEffect(() => {
    if (!saved) return;
    const id = setTimeout(() => setSaved(null), 3000);
    return () => clearTimeout(id);
  }, [saved]);
  useEffect(() => {
    if (!ask) return;
    const id = setTimeout(() => setAsk(null), 8000);
    return () => clearTimeout(id);
  }, [ask]);

  const back = () => {
    const last = history[history.length - 1];
    if (!last) return;
    track('next_card', { action: 'back', via: 'deck' });
    setHistory((h) => h.slice(0, -1));
    setRevote(last);
    setAsk(null);
    setSaved(null);
    setResult(null);
    failed.current = null;
    setAt(last.i);
    setAgain((n) => n + 1);
  };

  const askMine = () => {
    track('nudge_ask', { action: 'ask', via: 'deck' });
    setAt((n) => n + 1);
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
        onSwipe={() => {}}
        onGone={() => {
          onDecide(decide, answer.current);
          answer.current = null;
        }}
      >
        <View style={s.pad}>
          <DecideCard
            r={decide}
            onAnswer={(o) => {
              answer.current = o;
              ctl.current?.swipe(o === 'skipped' ? 'right' : 'left');
            }}
          />
        </View>
      </SwipeCard>
    );
  else if (!slot) top = <Done height={cardH} />;
  else
    top = (
      <SwipeCard
        key={`${deal}-${at}-${again}`}
        height={cardH}
        labels={slot.kind === 'arzi'}
        dragX={dragX}
        ctl={ctl}
        reasons={slot.kind === 'arzi' ? { mode: reasonMode, hold: reasonHold, ...labels } : undefined}
        blocked={slot.kind === 'arzi' && guestOut && revote?.i !== at}
        enterFrom={revote?.i === at ? (revote.v === 'approve' ? 'right' : 'left') : undefined}
        onBlocked={() => openLogin()}
        onSwipe={(side, reason) => onSwipe(at, side, reason)}
        onGone={() => gone(at)}
        testID={slot.kind === 'arzi' ? 'deck-card' : 'deck-turn'}
      >
        {slot.kind === 'turn' ? (
          <Turn item={item} setItem={setItem} onAsk={askMine} onLater={() => ctl.current?.swipe('left')} />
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

  const showRound = !!slot && !decide && slot.kind === 'arzi' && !!stageH;
  return (
    <View style={s.wrap}>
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
        {revote?.i === at && slot?.kind === 'arzi' && !decide ? (
          <View style={s.toast} pointerEvents="none">
            <Text style={s.toastT} testID="deck-you-said" numberOfLines={1}>
              {t('deck.youSaid', {
                side: t(revote.v === 'approve' ? 'card.yes' : 'card.no') + (revote.reason ? ` · ${t(`reason.${revote.reason}` as Key)}` : ''),
              })}
            </Text>
          </View>
        ) : null}
        {saved ? (
          <View style={[s.saved, { borderColor: saved.v === 'approve' ? M.yes : M.no }]} testID="deck-saved">
            <View style={{ flex: 1 }}>
              <Text style={[s.savedT, { color: saved.v === 'approve' ? M.yes : M.no }]} numberOfLines={1}>
                {t(saved.v === 'approve' ? 'card.yes' : 'card.no')} · {t(`reason.${saved.code}` as Key)}
              </Text>
              {saved.split ? <Text style={s.savedSub} numberOfLines={1}>{saved.split}</Text> : null}
            </View>
            <Pressable
              onPress={() => {
                setAsk({ r: saved.r, v: saved.v });
                setSaved(null);
              }}
              hitSlop={8}
              testID="deck-change"
              style={s.change}
            >
              <Text style={s.changeT}>{t('deck.change')}</Text>
            </Pressable>
          </View>
        ) : null}
        {result ? (
          <View style={s.toast} pointerEvents="none">
            <Text style={s.toastT} testID="deck-note" numberOfLines={1}>
              {result}
            </Text>
          </View>
        ) : null}
        {ask && stageH ? (
          <WhyStrip
            item={ask.r.item}
            v={ask.v}
            bottom={stageH - cardH + BTN / 2 + 14}
            onPick={addReason}
            onFlip={flip}
            onClose={() => setAsk(null)}
          />
        ) : null}
        {!showRound && !decide && stageH && history.length && (slot?.kind === 'turn' || !slot) ? (
          <View style={[s.round, { top: cardH - 24, justifyContent: 'center' }]} pointerEvents="box-none">
            <BackBtn onPress={back} />
          </View>
        ) : null}
        {showRound ? (
          <View style={[s.round, { top: cardH - BTN / 2 }]} pointerEvents="box-none">
            <RoundVote side="left" dragX={dragX} far={far} size={BTN} onPress={() => ctl.current?.swipe('left')} testID="deck-no" />
            {history.length ? <BackBtn onPress={back} /> : <View style={{ width: 48 }} />}
            <RoundVote side="right" dragX={dragX} far={far} size={BTN} onPress={() => ctl.current?.swipe('right')} testID="deck-yes" />
          </View>
        ) : null}
      </View>
    </View>
  );
}

/**
 * "Why Buy it?" for the vote just cast without a reason: sits above the buttons on the next card, goes
 * away on the next swipe or after 8 seconds. One tap adds the reason; it can also flip the vote.
 */
function WhyStrip({ item, v, bottom, onPick, onFlip, onClose }: { item: string; v: Verdict; bottom: number; onPick: (c: VoteReason) => void; onFlip: () => void; onClose: () => void }) {
  const { t } = useT();
  const yes = v === 'approve';
  const fg = yes ? M.onYesContainer : M.onNoContainer;
  return (
    <View style={[s.strip, { bottom, backgroundColor: yes ? M.yesContainer : M.noContainer }]} testID="deck-ask-why">
      <View style={s.stripHead}>
        <Text style={[s.stripT, { color: fg }]} numberOfLines={1}>
          {t(yes ? 'reason.whyYes' : 'reason.whyNo')} <Text style={s.stripItem}>{item}</Text>
        </Text>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t('deck.close')} hitSlop={10}>
          <X size={18} color={fg} />
        </Pressable>
      </View>
      <View style={s.chips}>
        {REASONS[v].map((code) => (
          <Pressable key={code} onPress={() => onPick(code)} style={[s.chip, { borderColor: yes ? M.yes : M.no }]} testID={`why-${code}`}>
            <Text style={[s.chipT, { color: fg }]}>{t(`reason.${code}` as Key)}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable onPress={onFlip} hitSlop={6} testID="deck-flip">
        <Text style={[s.flip, { color: fg }]}>{t('deck.changeTo', { side: t(yes ? 'card.no' : 'card.yes') })}</Text>
      </Pressable>
    </View>
  );
}

/** Back to the last arzi you voted on. */
function BackBtn({ onPress }: { onPress: () => void }) {
  const { t } = useT();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('deck.back')}
      testID="deck-back"
      style={({ pressed }) => [s.back, { transform: [{ scale: pressed ? 0.92 : 1 }] }]}
    >
      <Undo2 size={22} color={M.primary} strokeWidth={2.5} />
    </Pressable>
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
  wrap: { flex: 1, gap: 6 },
  err: { ...T.body, color: M.no, textAlign: 'center' },
  abs: { position: 'absolute', top: 0, left: 0, right: 0 },
  loading: { backgroundColor: M.surfaceContainerLow },
  pad: { flex: 1, padding: 24, justifyContent: 'center', gap: 12 },
  round: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 36 },
  strip: { position: 'absolute', left: 10, right: 10, borderRadius: 20, padding: 12, gap: 8, boxShadow: '0px 4px 14px rgba(35,26,22,0.18)' },
  stripHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stripT: { ...T.titleMedium, fontWeight: '800', flex: 1 },
  stripItem: { ...T.body, fontWeight: '400' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: M.surfaceContainerLowest },
  chipT: { ...T.labelLarge, fontWeight: '700' },
  flip: { ...T.labelLarge, textDecorationLine: 'underline', paddingHorizontal: 2 },
  saved: { position: 'absolute', top: 8, left: 10, right: 10, zIndex: 6, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: M.surfaceContainerLowest, borderWidth: 2, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8, boxShadow: '0px 4px 14px rgba(35,26,22,0.18)' },
  savedT: { ...T.titleMedium, fontWeight: '800' },
  savedSub: { ...T.bodySmall, color: M.onSurfaceVariant },
  change: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: M.surfaceContainerHigh },
  changeT: { ...T.labelLarge, color: M.onSurface },
  back: { width: 48, height: 48, marginTop: 8, borderRadius: 24, backgroundColor: M.surfaceContainerLowest, borderWidth: 1.5, borderColor: M.outlineVariant, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 3px 8px rgba(35,26,22,0.2)' },
  toast: { position: 'absolute', top: 10, alignSelf: 'center', backgroundColor: M.inverseSurface, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7, zIndex: 5 },
  toastT: { ...T.labelLarge, color: M.inverseOnSurface },
  pair: { flexDirection: 'row', gap: 12, marginTop: 8 },
  doneT: { ...T.headline, color: M.onSurface, textAlign: 'center' },
  doneSub: { ...T.body, color: M.onSurfaceVariant, textAlign: 'center', marginBottom: 8 },
  turnT: { ...T.headline, fontSize: 28, lineHeight: 36, color: M.onPrimaryContainer },
  turnSub: { ...T.bodyLarge, color: M.onPrimaryContainer },
  input: { ...T.bodyLarge, color: M.onSurface, borderWidth: 1, borderColor: M.outline, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: M.surfaceContainerLowest },
});
