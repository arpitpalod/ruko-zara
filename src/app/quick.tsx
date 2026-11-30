import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ReasonBtn } from '../components/RequestCard';
import { SwipeCard, type SwipeSide } from '../components/SwipeCard';
import { CirclePause, CirclePlus, ShoppingCart, Undo2 } from '../components/Icon';
import { Button } from '../components/ui';
import { api } from '../lib/api';
import { friendly, isGuestLimit } from '../lib/errors';
import { ago, applyVote, catLabel, inr } from '../lib/format';
import { useT, type Key } from '../lib/i18n';
import { splitByInterest, useInterests } from '../lib/interests';
import { photoUrl } from '../lib/photo';
import { byScore, trendScore } from '../lib/rank';
import { REASONS, type VoteReason } from '../lib/reasons';
import { openLogin, useUser } from '../lib/session';
import { M, R, T } from '../lib/theme';
import { track, trackOnce } from '../lib/track';
import type { FeedItem, Verdict } from '../lib/types';

/**
 * Quick vote (1 Dec, Arpit's idea from a friend's "make it like Tinder"): the open requests you haven't
 * voted on, one card at a time. Swipe right = Buy it (Le le), left = Skip it (Rehne de), then one tap for
 * the reason, so every vote still has one. After the third card comes "Your turn: what are you about to
 * buy?", the step most people never reach. Buttons under the card do the same as swiping.
 */
type Slot = { kind: 'arzi'; r: FeedItem } | { kind: 'turn' };
const TURN_AFTER = 3;

export default function QuickVote() {
  const { t } = useT();
  const user = useUser();
  const { picked } = useInterests();
  const [deck, setDeck] = useState<Slot[] | null>(null);
  const [at, setAt] = useState(0);
  const [pending, setPending] = useState<Verdict | null>(null); // swiped, waiting for the reason
  const [again, setAgain] = useState(0); // bumps to bring a card back (undo, or the vote failed)
  const [result, setResult] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [item, setItem] = useState('');
  const swipe = useRef<((side: SwipeSide) => void) | null>(null);

  useEffect(() => {
    let alive = true;
    api
      .feed('open')
      .then((rows) => {
        if (!alive) return;
        const now = Date.now();
        const score = new Map(rows.map((r) => [r.id, trendScore(r, now)]));
        const todo = rows.filter((r) => !r.my_vote && !r.hidden && r.user_id !== user.id && Date.parse(r.closes_at) > now);
        const [mine, rest] = splitByInterest(byScore(todo, score), picked);
        const cards: Slot[] = [...mine, ...rest].map((r) => ({ kind: 'arzi', r }));
        cards.splice(Math.min(TURN_AFTER, cards.length), 0, { kind: 'turn' });
        setDeck(cards);
        trackOnce('feed_seen:deck', 'feed_seen', { tab: 'deck', items: todo.length });
      })
      .catch((e) => alive && (setErr(friendly(e, t)), setDeck([])));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    const v: Verdict = side === 'right' ? 'approve' : 'reject';
    track('vote_open', { side: v === 'approve' ? 'yes' : 'no', via: 'deck' });
    setPending(v);
  };

  const vote = async (r: FeedItem, v: Verdict, reason: VoteReason) => {
    if (busy) return;
    setBusy(true);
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
      next();
    } catch (e) {
      setErr(friendly(e, t));
      setPending(null);
      setAgain((n) => n + 1);
      if (isGuestLimit(e)) openLogin();
    } finally {
      setBusy(false);
    }
  };

  const ask = () => {
    track('nudge_ask', { action: 'ask', via: 'deck' });
    next();
    router.push({ pathname: '/new', params: item.trim() ? { item: item.trim() } : {} });
  };

  return (
    <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
      <Text style={result ? s.result : s.hint} testID="deck-note">
        {result ?? t('deck.hint')}
      </Text>
      {err ? <Text style={s.err}>{err}</Text> : null}

      <View style={s.stage}>
        {deck === null ? (
          <View style={[s.placeholder]} />
        ) : !slot ? (
          <View style={s.done} testID="deck-done">
            <Text style={s.doneT}>{t('deck.doneTitle')}</Text>
            <Text style={s.doneSub}>{t('deck.doneSub')}</Text>
            <Button label={t('save.post')} icon={CirclePlus} size="lg" block onPress={() => router.push('/new')} testID="deck-post" />
            <Button label={t('deck.back')} variant="outlined" size="lg" block onPress={() => router.back()} />
          </View>
        ) : pending && slot.kind === 'arzi' ? (
          <View style={s.why} testID="deck-why">
            <Text style={s.whyItem} numberOfLines={2}>
              {slot.r.item} · {inr(slot.r.price_inr)}
            </Text>
            <Text style={s.whyT}>{t(pending === 'approve' ? 'reason.whyYes' : 'reason.whyNo')}</Text>
            <View style={s.grid}>
              {REASONS[pending].map((code) => (
                <View key={code} style={s.cell}>
                  <ReasonBtn
                    label={t(`reason.${code}` as Key)}
                    c={pending === 'approve' ? { bg: M.yesContainer, fg: M.onYesContainer, solid: M.yes } : { bg: M.noContainer, fg: M.onNoContainer, solid: M.no }}
                    onPress={() => vote(slot.r, pending, code)}
                    testID={`reason-${code}`}
                  />
                </View>
              ))}
            </View>
            <Button
              label={t('deck.undo')}
              icon={Undo2}
              variant="text"
              onPress={() => {
                setPending(null);
                setAgain((n) => n + 1);
              }}
              testID="deck-undo"
            />
          </View>
        ) : (
          <SwipeCard
            key={`${at}-${again}`}
            onSwipe={onSwipe}
            swipeRef={swipe}
            labels={slot.kind === 'arzi'}
            testID={slot.kind === 'arzi' ? 'deck-card' : 'deck-turn'}
          >
            {slot.kind === 'arzi' ? <Face r={slot.r} /> : <Turn item={item} setItem={setItem} />}
          </SwipeCard>
        )}
      </View>

      {slot && !pending ? (
        slot.kind === 'arzi' ? (
          <View style={s.btns}>
            <Button
              label={t('card.no')}
              icon={CirclePause}
              size="lg"
              colors={{ bg: M.noContainer, fg: M.onNoContainer }}
              onPress={() => swipe.current?.('left')}
              style={{ flex: 1 }}
              testID="deck-no"
            />
            <Button
              label={t('card.yes')}
              icon={ShoppingCart}
              size="lg"
              colors={{ bg: M.yesContainer, fg: M.onYesContainer }}
              onPress={() => swipe.current?.('right')}
              style={{ flex: 1 }}
              testID="deck-yes"
            />
          </View>
        ) : (
          <View style={s.btns}>
            <Button label={t('nudge.notNow')} variant="outlined" size="lg" onPress={() => swipe.current?.('left')} style={{ flex: 1 }} testID="deck-later" />
            <Button label={t('nudge.askMine')} icon={CirclePlus} size="lg" onPress={ask} style={{ flex: 1 }} testID="deck-ask" />
          </View>
        )
      ) : null}
      {deck && slot ? <Text style={s.count}>{t('deck.left', { n: left })}</Text> : null}
    </ScrollView>
  );
}

/** A request, as big as the card: photo, what, how much, and why. */
function Face({ r }: { r: FeedItem }) {
  const { t } = useT();
  const [broken, setBroken] = useState(false);
  const photo = broken ? null : photoUrl(r.photo);
  return (
    <View style={{ gap: 10 }}>
      {photo ? (
        <View style={s.photo}>
          <Image source={{ uri: photo }} style={{ width: '100%', height: '100%' }} resizeMode="contain" onError={() => setBroken(true)} />
        </View>
      ) : null}
      <Text style={s.item}>{r.item}</Text>
      <Text style={s.price}>{inr(r.price_inr)}</Text>
      <Text style={s.meta} numberOfLines={1}>
        {catLabel(r.category, t)} · {ago(r.created_at, t)} · {r.handle}
      </Text>
      <Text style={s.reason}>{r.reason}</Text>
      {r.alternative ? <Text style={s.alt}>{t('deck.alt', { alt: r.alternative })}</Text> : null}
    </View>
  );
}

/** "Your turn": what are you about to buy? Typed here, carried into the New request form. */
function Turn({ item, setItem }: { item: string; setItem: (v: string) => void }) {
  const { t } = useT();
  return (
    <View style={{ gap: 12, flex: 1, justifyContent: 'center' }}>
      <Text style={s.turnT}>{t('deck.turnTitle')}</Text>
      <Text style={s.turnSub}>{t('deck.turnSub')}</Text>
      <TextInput
        value={item}
        onChangeText={setItem}
        placeholder={t('new.itemPh')}
        placeholderTextColor={M.onSurfaceVariant}
        maxLength={80}
        style={s.input}
        testID="deck-turn-input"
      />
    </View>
  );
}

const s = StyleSheet.create({
  page: { padding: 16, gap: 14, width: '100%', maxWidth: 560, alignSelf: 'center' },
  hint: { ...T.bodySmall, color: M.onSurfaceVariant, textAlign: 'center' },
  result: { ...T.labelLarge, color: M.onSurface, textAlign: 'center' },
  err: { ...T.body, color: M.no, textAlign: 'center' },
  stage: { minHeight: 400 },
  placeholder: { minHeight: 380, borderRadius: R.xl, backgroundColor: M.surfaceContainerLow },
  photo: { height: 150, borderRadius: R.md, backgroundColor: '#FFFFFF', borderWidth: StyleSheet.hairlineWidth, borderColor: M.outlineVariant, padding: 10, overflow: 'hidden' },
  item: { ...T.titleLarge, color: M.onSurface },
  price: { ...T.headline, color: M.primary },
  meta: { ...T.bodySmall, color: M.onSurfaceVariant },
  reason: { ...T.bodyLarge, color: M.onSurface },
  alt: { ...T.body, color: M.onSurfaceVariant },
  why: { gap: 12, padding: 20, borderRadius: R.xl, backgroundColor: M.surfaceContainerLowest, borderWidth: StyleSheet.hairlineWidth, borderColor: M.outlineVariant, minHeight: 380, justifyContent: 'center' },
  whyItem: { ...T.titleSmall, color: M.onSurfaceVariant },
  whyT: { ...T.titleLarge, color: M.onSurface },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { width: '48%', flexGrow: 1 },
  btns: { flexDirection: 'row', gap: 12 },
  count: { ...T.bodySmall, color: M.onSurfaceVariant, textAlign: 'center' },
  done: { gap: 12, padding: 20, borderRadius: R.xl, backgroundColor: M.surfaceContainerLowest, borderWidth: StyleSheet.hairlineWidth, borderColor: M.outlineVariant, minHeight: 380, justifyContent: 'center' },
  doneT: { ...T.titleLarge, color: M.onSurface, textAlign: 'center' },
  doneSub: { ...T.body, color: M.onSurfaceVariant, textAlign: 'center', marginBottom: 8 },
  turnT: { ...T.headline, color: M.onSurface },
  turnSub: { ...T.body, color: M.onSurfaceVariant },
  input: { ...T.bodyLarge, color: M.onSurface, borderWidth: 1, borderColor: M.outline, borderRadius: R.md, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: M.surface },
});
