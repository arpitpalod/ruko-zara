import { IconText, Vote } from '../../components/Icon';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Deck } from '../../components/Deck';
import type { ReasonMode } from '../../components/SwipeCard';
import { SavingsHeader } from '../../components/SavingsHeader';
import { UpdateBanner } from '../../components/UpdateBanner';
import { api, isDemo } from '../../lib/api';
import { friendly } from '../../lib/errors';
import { applyVote } from '../../lib/format';
import { useT } from '../../lib/i18n';
import { useUser, openLogin } from '../../lib/session';
import { M, R, T } from '../../lib/theme';
import { InterestsIntro } from '../../components/InterestsIntro';
import { useInterests } from '../../lib/interests';
import { loadNudgeState, markAsked, type NudgeState } from '../../lib/nudges';
import { refreshMine, useMine } from '../../lib/savings';
import type { FeedItem, Outcome, Verdict } from '../../lib/types';

/**
 * Home (1 Dec, Arpit: "remove the normal feed, keep the deck only"): the swipe deck fills the screen under
 * a slim savings bar with "Post". Results live on the Profile tab.
 */
export default function Home() {
  const user = useUser();
  const { t } = useT();
  const [open, setOpen] = useState<FeedItem[] | null>(null);
  const [version, setVersion] = useState(0); // a fresh load deals the deck again
  const [err, setErr] = useState<string | null>(null);
  // Guests get 20 free votes; null once the email is verified.
  const [left, setLeft] = useState<number | null>(null);
  const slim = useRef(new Animated.Value(999)).current; // the savings bar, always in its slim form
  // Dev site only (1 Dec): try the three ways of picking a reason while swiping (also ?reasons=fan|dial).
  const [mode, setMode] = useState<ReasonMode>(() => {
    const q = typeof window !== 'undefined' && window.location ? new URLSearchParams(window.location.search).get('reasons') : null;
    return q === 'fan' || q === 'dial' ? q : 'rail';
  });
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
      const [o, bannedIds] = await Promise.all([
        api.feed('open'),
        user.isAdmin ? api.adminBannedIds().catch(() => [] as string[]) : Promise.resolve([] as string[]),
      ]);
      const bannedSet = new Set(bannedIds);
      // Admins: hidden arzi and banned people's arzi live on their own page, not here.
      const keep = (rows: FeedItem[]) => (user.isAdmin ? rows.filter((r) => !r.hidden && !bannedSet.has(r.user_id)) : rows);
      // Your own arzi live in My requests.
      setOpen(keep(o).filter((r) => !user.id || r.user_id !== user.id));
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

  // First time: "What do you shop for?" (also after a shared link's "All requests").
  if (asked === undefined) return <View style={{ flex: 1, backgroundColor: M.surface }} />;
  if (!asked) return <InterestsIntro onDone={finishIntro} />;

  return (
    <View style={{ flex: 1 }}>
      <SavingsHeader scrollY={slim} postButton />
      <View style={s.page}>
        <UpdateBanner />
        {left !== null && left <= 5 ? (
          <Pressable onPress={() => openLogin()} style={s.guest}>
            <IconText icon={Vote} size={18} color={M.onPrimaryContainer} style={s.guestT}>
              {left > 0 ? t('feed.guestLeft', { n: left }) : t('feed.guestOut')}
            </IconText>
          </Pressable>
        ) : null}
        {err ? <Text style={s.err}>{err}</Text> : null}
        {isDemo ? (
          <View style={s.modes} testID="reason-modes">
            <Text style={s.modesT}>Reasons:</Text>
            {(['rail', 'fan', 'dial'] as const).map((m) => (
              <Pressable key={m} onPress={() => setMode(m)} style={[s.mode, m === mode ? s.modeOn : null]} testID={`mode-${m}`}>
                <Text style={[s.modeT, m === mode ? { color: M.onPrimary } : null]}>{{ rail: '1 Rail', fan: '2 Fan', dial: '3 Dial' }[m]}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        <Deck
          reasonMode={mode}
          rows={open}
          version={version}
          picked={picked}
          meId={user.id}
          guestOut={left === 0}
          onVoted={counted}
          decide={toDecide}
          onDecide={answerDecide}
        />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8, gap: 10, width: '100%', maxWidth: 560, alignSelf: 'center' },
  err: { ...T.body, color: M.no },
  modes: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  modesT: { ...T.labelMedium, color: M.onSurfaceVariant },
  mode: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: R.full, borderWidth: 1, borderColor: M.outline },
  modeOn: { backgroundColor: M.primary, borderColor: M.primary },
  modeT: { ...T.labelMedium, color: M.onSurface },
  guest: { backgroundColor: M.primaryContainer, borderRadius: R.lg, paddingHorizontal: 16, paddingVertical: 12 },
  guestT: { ...T.labelLarge, color: M.onPrimaryContainer },
});
