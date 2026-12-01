import { IconText, Vote } from '../../components/Icon';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Deck } from '../../components/Deck';
import { InstallHint } from '../../components/InstallHint';
import { RequestCard } from '../../components/RequestCard';
import { SavingsHeader } from '../../components/SavingsHeader';
import { UpdateBanner } from '../../components/UpdateBanner';
import { api, isDemo } from '../../lib/api';
import { friendly, isGuestLimit } from '../../lib/errors';
import { applyVote } from '../../lib/format';
import { useT } from '../../lib/i18n';
import { useUser, openLogin } from '../../lib/session';
import { M, R, T } from '../../lib/theme';
import { InterestsIntro } from '../../components/InterestsIntro';
import { useInterests } from '../../lib/interests';
import { loadNudgeState, markAsked, type NudgeState } from '../../lib/nudges';
import { refreshMine, useMine } from '../../lib/savings';
import type { VoteReason } from '../../lib/reasons';
import type { FeedItem, Outcome, Verdict } from '../../lib/types';

/**
 * Home (1 Dec, Arpit: "remove the normal feed, keep the deck only"): the swipe deck on top, then what you
 * voted on that's still open, then results of the ones that closed. The savings line stays as a slim bar
 * with "Post", so the deck gets the screen.
 */
export default function Home() {
  const user = useUser();
  const { t } = useT();
  const [open, setOpen] = useState<FeedItem[] | null>(null);
  const [closed, setClosed] = useState<FeedItem[]>([]);
  const [version, setVersion] = useState(0); // a fresh load deals the deck again
  const [err, setErr] = useState<string | null>(null);
  // Guests get 20 free votes; null once the email is verified.
  const [left, setLeft] = useState<number | null>(null);
  const [banned, setBanned] = useState<Set<string>>(new Set()); // admins only
  const slim = useRef(new Animated.Value(999)).current; // the savings bar, always in its slim form
  const { picked, asked, learn, finishIntro } = useInterests();
  const mine = useMine();
  const [nudge, setNudge] = useState<NudgeState | null>(null);
  useFocusEffect(
    useCallback(() => {
      loadNudgeState().then(setNudge, () => {});
    }, []),
  );

  const load = useCallback(async () => {
    try {
      setErr(null);
      if (user.email) setLeft(null);
      else api.guestVotesLeft().then(setLeft, () => setLeft(null));
      const [o, c, bannedIds] = await Promise.all([
        api.feed('open'),
        api.feed('closed'),
        user.isAdmin ? api.adminBannedIds().catch(() => [] as string[]) : Promise.resolve([] as string[]),
      ]);
      const bannedSet = new Set(bannedIds);
      setBanned(bannedSet);
      // Admins: hidden arzi and banned people's arzi live on their own page, not here.
      const keep = (rows: FeedItem[]) => (user.isAdmin ? rows.filter((r) => !r.hidden && !bannedSet.has(r.user_id)) : rows);
      // Your own arzi live in My requests.
      setOpen(keep(o).filter((r) => !user.id || r.user_id !== user.id));
      setClosed(keep(c));
      setVersion((n) => n + 1);
      learn(keep(o));
    } catch (e: any) {
      setErr(friendly(e, t));
      setOpen((x) => x ?? []);
    }
  }, [user.id, user.email, user.isAdmin, t, learn]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const counted = (r: FeedItem, v: Verdict) => {
    const isNew = !r.my_vote;
    setOpen((xs) => xs && xs.map((x) => (x.id === r.id ? (x.preview ? { ...x, my_vote: v } : applyVote(x, v)) : x)));
    if (isNew) setLeft((n) => (n === null ? n : Math.max(0, n - 1)));
  };

  // Changing a vote from the list below.
  const onVote = async (id: string, v: Verdict, reason: VoteReason) => {
    const item = open?.find((x) => x.id === id);
    if (!item?.my_vote && left === 0) return openLogin();
    if (item) counted(item, v);
    try {
      await api.vote(id, v, reason);
    } catch (e: any) {
      setErr(friendly(e, t));
      if (isGuestLimit(e)) {
        setLeft(0);
        openLogin();
      }
      load();
    }
  };

  const answerDecide = async (r: FeedItem, o: Outcome | null) => {
    const asked = await markAsked(r.id);
    setNudge((x) => (x ? { ...x, asked } : x));
    if (!o) return;
    try {
      await api.setOutcome(r.id, o);
      refreshMine().catch(() => {});
    } catch (e: any) {
      setErr(friendly(e, t));
    }
  };
  const toDecide = nudge && user.id ? mine.toDecide.find((r) => !nudge.asked.includes(r.id)) : undefined;
  const voted = (open ?? []).filter((r) => r.my_vote);

  // First time: "What do you shop for?" (also after a shared link's "All requests").
  if (asked === undefined) return <View style={{ flex: 1, backgroundColor: M.surface }} />;
  if (!asked) return <InterestsIntro onDone={finishIntro} />;

  const card = (r: FeedItem) => (
    <View key={r.id} style={{ marginBottom: 14 }}>
      <RequestCard r={r} meId={user.id} onVote={onVote} onPress={() => router.push(`/request/${r.id}`)} authorBanned={banned.has(r.user_id)} />
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <SavingsHeader scrollY={slim} postButton />
      <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
        <UpdateBanner />
        {left !== null && left <= 5 ? (
          <Pressable onPress={() => openLogin()} style={s.guest}>
            <IconText icon={Vote} size={18} color={M.onPrimaryContainer} style={s.guestT}>
              {left > 0 ? t('feed.guestLeft', { n: left }) : t('feed.guestOut')}
            </IconText>
          </Pressable>
        ) : null}
        {err ? <Text style={s.err}>{err}</Text> : null}

        <Deck
          rows={open}
          version={version}
          picked={picked}
          meId={user.id}
          guestOut={left === 0}
          onVoted={counted}
          decide={toDecide}
          onDecide={answerDecide}
        />

        <InstallHint />
        {isDemo ? <Text style={s.demo}>{t('feed.demo')}</Text> : null}

        {voted.length ? (
          <View>
            <Text style={s.sectionH}>{t('feed.votedHeader', { n: voted.length })}</Text>
            {voted.map(card)}
          </View>
        ) : null}
        {open ? (
          <View testID="results">
            <Text style={s.sectionH}>{t('feed.tabResults')}</Text>
            {closed.length ? closed.map(card) : <Text style={s.empty}>{t('feed.emptyResults')}</Text>}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  page: { padding: 16, paddingTop: 12, gap: 14, width: '100%', maxWidth: 560, alignSelf: 'center' },
  sectionH: { ...T.titleMedium, color: M.onSurface, marginTop: 10, marginBottom: 10 },
  demo: { ...T.labelMedium, color: M.onSurfaceVariant, backgroundColor: M.surfaceContainerHigh, alignSelf: 'center', paddingHorizontal: 10, paddingVertical: 5, borderRadius: R.sm, overflow: 'hidden' },
  err: { ...T.body, color: M.no },
  guest: { backgroundColor: M.primaryContainer, borderRadius: R.lg, paddingHorizontal: 16, paddingVertical: 12 },
  guestT: { ...T.labelLarge, color: M.onPrimaryContainer },
  empty: { ...T.body, textAlign: 'center', color: M.onSurfaceVariant, marginTop: 12, marginBottom: 24 },
});
