import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { api } from '../lib/api';
import { friendly, isGuestLimit } from '../lib/errors';
import { applyVote } from '../lib/format';
import { useT, type Key } from '../lib/i18n';
import { splitByInterest } from '../lib/interests';
import { byScore, trendScore } from '../lib/rank';
import { REASONS, type VoteReason } from '../lib/reasons';
import { openLogin } from '../lib/session';
import { M, R, T } from '../lib/theme';
import { takeDeckNote } from '../lib/deckNote';
import { holdKeyboard } from '../lib/keepKeyboard';
import { learnForced, markLearned, needsLearning } from '../lib/learn';
import { noteVote, track, trackOnce } from '../lib/track';
import type { Comment, FeedItem, Outcome, Verdict } from '../lib/types';
import { ArziView } from './ArziView';
import { DecideCard } from './FeedNudges';
import { Check, CirclePlus, MessageCircle, Pointer, Undo2, X, type LucideIcon } from './Icon';
import { BagMark } from './Logo';
import { cardStyle, SwipeCard, type SwipeControl, type SwipeKey, type SwipeSide } from './SwipeCard';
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
type Slot = { kind: 'arzi'; r: FeedItem } | { kind: 'turn' } | { kind: 'learn' };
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
  // Buttons sit under the card (Tinder-style, 1 Dec), so the card ends above them.
  const cardH = Math.max(280, stageH - PEEK - BTN - 14);
  const [deck, setDeck] = useState<Slot[] | null>(null);
  const [at, setAt] = useState(0);
  const [deal, setDeal] = useState(0); // each new deal starts its cards fresh
  const [again, setAgain] = useState(0); // a card brought back after a failed vote starts fresh
  // "Why?" after a vote without a reason (a flick or a button): on the next card, never in the way.

  const failed = useRef<number | null>(null);
  // Back button (1 Dec, Arpit): the arzi voted on in this deal, latest last. Going back brings the card
  // back showing your vote; swiping it again changes the vote (a vote can't be taken back without a
  // database change, so swiping the same way keeps it, reason included).
  const [history, setHistory] = useState<{ i: number; v: Verdict; reason: VoteReason | null }[]>([]);
  const [revote, setRevote] = useState<{ i: number; v: Verdict; reason: VoteReason | null } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [item, setItem] = useState('');
  const [opinions, setOpinions] = useState<{ id: string; list: Comment[] } | null>(null);
  const answer = useRef<Outcome | null>(null);
  const ctl = useRef<SwipeControl | null>(null);
  const dragX = useRef(new Animated.Value(0)).current;

  // A reload that brings nothing new (coming back from an arzi, say) leaves the deck where it was, and it
  // never deals while a reason is being picked.
  const now = useRef({ deck, at });
  now.current = { deck, at };
  // On a computer (3 Dec, Arpit): the arrow keys play the deck, reasons included. ← / → leans the card and
  // shows that side's reasons, ↓ / ↑ pick one, the same arrow again (or Enter) votes, the other arrow or Esc
  // puts it back. Only while ✕ / ✓ are showing; not while typing, not with a modifier key, no key repeat.
  const arrows = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'web' || typeof window === 'undefined') return;
      const KEYS: Record<string, SwipeKey> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Enter: 'enter', Escape: 'escape' };
      const onKey = (e: KeyboardEvent) => {
        const k = KEYS[e.key];
        if (!k || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
        const el = document.activeElement as HTMLElement | null;
        if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
        if (!arrows.current) return;
        via.current = 'key';
        if (ctl.current?.key?.(k)) e.preventDefault();
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }, []),
  );
  // Back from voting on an arzi page: move past it and say how that vote compares.
  useFocusEffect(
    useCallback(() => {
      const n = takeDeckNote();
      if (!n) return;
      const cur = now.current;
      const top = cur.deck?.[cur.at];
      if (top?.kind === 'arzi' && top.r.id === n.id) {
        setHistory((h) => [...h, { i: cur.at, v: n.v, reason: n.reason }]);
        setAt(cur.at + 1);
      }
    }, []),
  );

  // First time on this phone and no votes yet: a practice card comes first (4 Dec, Arpit).
  const [learn, setLearn] = useState<boolean | null>(null);
  useEffect(() => {
    needsLearning().then(setLearn, () => setLearn(false));
  }, []);

  useEffect(() => {
    if (!rows || learn === null) return;
    const t0 = Date.now();
    const score = new Map(rows.map((r) => [r.id, trendScore(r, t0)]));
    // Your own arzi too (2 Dec, Arpit: askers can vote on their own; it counts like any vote).
    const todo = rows.filter((r) => !r.my_vote && !r.hidden && Date.parse(r.closes_at) > t0);
    const [mine, rest] = splitByInterest(byScore(todo, score), picked);
    const fresh = [...mine, ...rest];
    const cur = now.current;
    const waiting = cur.deck?.slice(cur.at).flatMap((x) => (x.kind === 'arzi' ? [x.r.id] : []));
    const same = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
    if (waiting && same(waiting, fresh.map((r) => r.id))) return;
    const cards: Slot[] = fresh.map((r) => ({ kind: 'arzi', r }));
    cards.splice(Math.min(TURN_AFTER, cards.length), 0, { kind: 'turn' });
    if (learn && (learnForced() || !rows.some((r) => r.my_vote))) cards.unshift({ kind: 'learn' });
    setDeck(cards);
    setHistory([]);
    setRevote(null);
    setDeal((n) => n + 1);
    setAt(0);
    trackOnce('feed_seen:deck', 'feed_seen', { tab: 'deck', items: todo.length });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, learn]);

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
    failed.current = null;
    const card = deck?.[i];
    if (card?.kind === 'turn') return track('nudge_ask', { action: 'not_now', via: 'deck' });
    if (card?.kind === 'learn') {
      track('learn_done', {
        how: via.current,
        side: side === 'right' ? 'yes' : 'no',
        reason: reason !== null,
        demos: demos.current,
        secs: Math.round((Date.now() - learnAt.current) / 1000),
      });
      via.current = 'drag';
      markLearned(); // practice: no vote
      setLearn(false); // and not again if the deck is dealt anew
      nudgesLeft.current = 3;
      return;
    }
    if (card?.kind !== 'arzi') return;
    const v: Verdict = side === 'right' ? 'approve' : 'reject';
    track('vote_open', { side: side === 'right' ? 'yes' : 'no', via: 'deck', reason: reason !== null });
    const prev = revote?.i === i ? revote : null;
    setRevote(null);
    const code = reason === null ? (prev && prev.v === v ? prev.reason : null) : reasonsOf(v)[reason];
    noteVote({ via: via.current, wiggled: wiggled.current, again: !!prev });
    via.current = 'drag';
    vote(i, prev ? { ...card.r, my_vote: prev.v } : card.r, v, code);
  };

  /** Counts at once; the card is already flying. If it fails, the card comes back. */
  const vote = async (i: number, r: FeedItem, v: Verdict, reason: VoteReason | null) => {
    try {
      await api.vote(r.id, v, reason ?? undefined);
      setHistory((h) => [...h.filter((x) => x.i !== i), { i, v, reason }]);

      onVoted(r, v);
    } catch (e) {
      setErr(friendly(e, t));
      failed.current = i;
      setAt(i);
      setAgain((n) => n + 1);
      if (isGuestLimit(e)) openLogin();
    }
  };

  // The crowd's answer, shown only when you come back to an arzi with the back button (1 Dec, Arpit:
  // nothing after a vote should get in the way of the next card).
  const splitText = (r: FeedItem, v: Verdict) => {
    if (r.preview) return null;
    const a = applyVote(r, v);
    const yes = a.approve_count + (a.demo_approve ?? 0);
    const no = a.reject_count + (a.demo_reject ?? 0);
    const pct = Math.round((100 * (v === 'approve' ? yes : no)) / Math.max(1, yes + no));
    return t('deck.result', { pct, side: t(v === 'approve' ? 'card.yes' : 'card.no') });
  };

  const back = () => {
    const last = history[history.length - 1];
    if (!last) return;
    track('next_card', { action: 'back', via: 'deck' });
    setHistory((h) => h.slice(0, -1));
    setRevote(last);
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
  // Straight to typing an opinion: the arzi page opens with its opinion box focused.
  const open = (id: string) => {
    holdKeyboard();
    router.push({ pathname: '/request/[id]', params: { id, comment: '1' } });
  };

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
              if (o === null) track('decide_answer', { answer: 'later' });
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
        labels={slot.kind !== 'turn'}
        dragX={dragX}
        ctl={ctl}
        reasons={slot.kind !== 'turn' ? labels : undefined}
        onGrab={() => {
          grabbed.current = true;
          via.current = 'drag';
        }}
        blocked={slot.kind === 'arzi' && guestOut && revote?.i !== at}
        enterFrom={revote?.i === at ? (revote.v === 'approve' ? 'right' : 'left') : undefined}
        onBlocked={() => openLogin()}
        onSwipe={(side, reason) => onSwipe(at, side, reason)}
        onGone={() => gone(at)}
        testID={slot.kind === 'arzi' ? 'deck-card' : slot.kind === 'learn' ? 'deck-learn' : 'deck-turn'}
      >
        {slot.kind === 'learn' ? (
          <Learn />
        ) : slot.kind === 'turn' ? (
          <Turn item={item} setItem={setItem} onAsk={askMine} onLater={() => ctl.current?.swipe('left')} />
        ) : (
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
            <ArziView
              r={revote?.i === at ? applyVote(slot.r, revote.v) : slot.r}
              photoH={photoH}
              fitH={cardH - 20}
              deck
              onOpen={() => router.push(`/request/${slot.r.id}`)}
              opinions={opinions?.id === slot.r.id ? opinions.list : null}
              onOpinions={() => open(slot.r.id)}
            />
          </ScrollView>
        )}
      </SwipeCard>
    );

  // The practice card shows the moves by itself (Arpit: "B with a hint of A"): it leans right with Buy it's
  // reasons, comes back, leans left, comes back; and again every 5 s while untouched (Arpit: "keep it
  // moving"). A finger on the card stops it.
  const grabbed = useRef(false);
  // How a vote is cast, for the event log (4 Dec): a drag unless a button or key said otherwise.
  const via = useRef<'drag' | 'button' | 'key'>('drag');
  const demos = useRef(0);
  const learnAt = useRef(0);
  const wiggled = useRef(false);
  const learnTop = !decide && slot?.kind === 'learn' && !!stageH;
  useEffect(() => {
    if (!learnTop) return;
    grabbed.current = false;
    trackOnce('learn_shown', 'learn_shown');
    learnAt.current = Date.now();
    demos.current = 0;
    const steps: [number, SwipeKey][] = [
      [900, 'right'],
      [1600, 'escape'],
      [700, 'left'],
      [1600, 'escape'],
    ];
    let i = 0;
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      const [d, k] = steps[i % steps.length];
      timer = setTimeout(
        () => {
          if (grabbed.current) return;
          if (i % steps.length === 0) demos.current += 1;
          ctl.current?.key?.(k);
          i += 1;
          next();
        },
        d + (i > 0 && i % steps.length === 0 ? 4100 : 0), // 5 s still between rounds
      );
    };
    next();
    return () => clearTimeout(timer);
  }, [learnTop, deal]);

  // And then (Arpit: "nudge by moving the card as well", "keep it moving"): the first 3 real cards after the
  // practice card wiggle every 5 s while untouched.
  const nudgesLeft = useRef(0);
  const realTop = !decide && slot?.kind === 'arzi' && !!stageH ? `${deal}-${at}-${again}` : null;
  useEffect(() => {
    wiggled.current = false;
    if (!realTop || nudgesLeft.current <= 0) return;
    nudgesLeft.current -= 1;
    grabbed.current = false;
    const timer = setInterval(() => {
      if (grabbed.current) return;
      wiggled.current = true;
      ctl.current?.nudge?.();
    }, 5000);
    return () => clearInterval(timer);
  }, [realTop]);

  const showRound = !!slot && !decide && slot.kind !== 'turn' && !!stageH;
  const empty = !!deck && !slot && !decide;
  useEffect(() => {
    if (empty) trackOnce('deck_empty', 'deck_empty', { cards: deck?.length ?? 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empty]);
  arrows.current = showRound;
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
              {!behind ? <Done height={cardH} bare /> : behind.kind === 'turn' ? <Turn item={item} /> : behind.kind === 'learn' ? <Learn /> : <ArziView r={behind.r} photoH={photoH} deck />}
            </Animated.View>
          </Animated.View>
        ) : null}
        <View style={s.abs} pointerEvents="box-none">
          {top}
        </View>
        {revote?.i === at && slot?.kind === 'arzi' && !decide ? (
          // At the card's foot, inside its width (3 Dec: one long line ran off both sides and hid the title).
          <View style={[s.toast, stageH ? { bottom: stageH - cardH + 10 } : { top: 10 }]} pointerEvents="none">
            <Text style={s.toastT} testID="deck-you-said" numberOfLines={2}>
              {t('deck.youSaid', {
                side: t(revote.v === 'approve' ? 'card.yes' : 'card.no') + (revote.reason ? ` · ${t(`reason.${revote.reason}` as Key)}` : ''),
              })}
            </Text>
            {slot.kind === 'arzi' && splitText(slot.r, revote.v) ? (
              <Text style={s.toastSub} testID="deck-split" numberOfLines={2}>
                {splitText(slot.r, revote.v)}
              </Text>
            ) : null}
          </View>
        ) : null}
        {stageH && !decide && deck ? (
          // Tinder-style row under the card: back (small), Skip it, Buy it, opinions (small).
          <View style={[s.round, { top: cardH + PEEK + 4 }]} pointerEvents="box-none">
            <SmallBtn icon={Undo2} color="#D99000" label={t('deck.back')} onPress={history.length ? back : undefined} testID={history.length ? 'deck-back' : undefined} />
            <View style={!showRound ? s.hidden : null} pointerEvents={showRound ? 'auto' : 'none'}>
              <RoundVote side="left" light dragX={dragX} far={far} size={BTN} onPress={() => {
                  via.current = 'button';
                  ctl.current?.swipe('left');
                }} testID="deck-no" />
            </View>
            <View style={!showRound ? s.hidden : null} pointerEvents={showRound ? 'auto' : 'none'}>
              <RoundVote side="right" light dragX={dragX} far={far} size={BTN} onPress={() => {
                  via.current = 'button';
                  ctl.current?.swipe('right');
                }} testID="deck-yes" />
            </View>
            <SmallBtn
              icon={MessageCircle}
              color="#2F6FD6"
              label={t('arzi.readAll')}
              onPress={showRound && slot?.kind === 'arzi' ? () => open(slot.r.id) : undefined}
              testID={showRound ? 'deck-opinions' : undefined}
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** The small round buttons either side: back to the last arzi, and its opinions. Faded when there's
 *  nothing to do, so the row never jumps. */
function SmallBtn({ icon: I, color, label, onPress, testID }: { icon: LucideIcon; color: string; label: string; onPress?: () => void; testID?: string }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
      style={({ pressed }) => [s.small, { opacity: onPress ? 1 : 0.35, transform: [{ scale: pressed ? 0.92 : 1 }] }]}
    >
      <I size={22} color={color} strokeWidth={2.6} />
    </Pressable>
  );
}

/** "Your turn": what are you about to buy? Typed here, carried into the New request form. */
/** The practice card: what Ruko Zara is and how to vote, learnt by doing it once. Counts as no vote. */
function Learn() {
  const { t } = useT();
  const row = (I: LucideIcon, color: string, text: string) => (
    <View style={s.learnRow}>
      <View style={[s.learnIcon, { borderColor: color }]}>
        <I size={20} color={color} strokeWidth={2.75} />
      </View>
      <Text style={s.learnT}>{text}</Text>
    </View>
  );
  return (
    <View style={s.learn} testID="learn-card">
      <BagMark size={48} />
      <Text style={s.learnTitle}>{t('learn.title')}</Text>
      <Text style={s.learnWhat}>{t('learn.what')}</Text>
      <View style={s.learnRows}>
        {row(Check, M.yes, t('learn.right', { v: t('card.yes') }))}
        {row(X, M.no, t('learn.left', { v: t('card.no') }))}
        {row(Pointer, M.primary, t('learn.reason'))}
      </View>
      <Text style={s.learnNote}>{t('learn.practice')}</Text>
    </View>
  );
}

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
  learn: { flex: 1, justifyContent: 'center', paddingHorizontal: 26, paddingVertical: 24, gap: 14 },
  learnTitle: { ...T.headline, color: M.onSurface, marginTop: 4 },
  learnWhat: { ...T.bodyLarge, fontSize: 18, lineHeight: 26, color: M.onSurface },
  learnRows: { gap: 14, marginTop: 6 },
  learnRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  learnIcon: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  learnT: { ...T.bodyLarge, fontSize: 17, lineHeight: 24, color: M.onSurface, flex: 1 },
  learnNote: { ...T.bodySmall, color: M.onSurfaceVariant, marginTop: 6 },
  wrap: { flex: 1, gap: 6 },
  err: { ...T.body, color: M.no, textAlign: 'center' },
  abs: { position: 'absolute', top: 0, left: 0, right: 0 },
  loading: { backgroundColor: M.surfaceContainerLow },
  pad: { flex: 1, padding: 24, justifyContent: 'center', gap: 12 },
  round: { position: 'absolute', left: 0, right: 0, height: BTN, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 22 },
  hidden: { opacity: 0 },
  small: { width: 46, height: 46, borderRadius: 23, backgroundColor: M.surfaceContainerLowest, borderWidth: 1, borderColor: M.outlineVariant, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 3px 10px rgba(35,26,22,0.12)' },
  toast: { position: 'absolute', left: 28, right: 28, backgroundColor: M.inverseSurface, borderRadius: R.lg, paddingHorizontal: 14, paddingVertical: 8, zIndex: 5 },
  toastT: { ...T.labelLarge, color: M.inverseOnSurface, textAlign: 'center' },
  toastSub: { ...T.bodySmall, color: M.inverseOnSurface, opacity: 0.85, textAlign: 'center' },
  pair: { flexDirection: 'row', gap: 12, marginTop: 8 },
  doneT: { ...T.headline, color: M.onSurface, textAlign: 'center' },
  doneSub: { ...T.body, color: M.onSurfaceVariant, textAlign: 'center', marginBottom: 8 },
  turnT: { ...T.headline, fontSize: 28, lineHeight: 36, color: M.onPrimaryContainer },
  turnSub: { ...T.bodyLarge, color: M.onPrimaryContainer },
  input: { ...T.bodyLarge, color: M.onSurface, borderWidth: 1, borderColor: M.outline, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: M.surfaceContainerLowest },
});
