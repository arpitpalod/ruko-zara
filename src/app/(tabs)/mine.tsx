import AsyncStorage from '@react-native-async-storage/async-storage';
import { BadgeCheck, CirclePlus, EyeOff, IconText, LogOut, MessageCircle, PartyPopper, ShoppingBag } from '../../components/Icon';
import { Button, Segmented } from '../../components/ui';
import { adminHiddenArzi } from '../../lib/adminHidden';
import { forgetMine, refreshMine } from '../../lib/savings';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { InstallHint } from '../../components/InstallHint';
import { RequestCard } from '../../components/RequestCard';
import { friendly } from '../../lib/errors';
import { api, isDemo } from '../../lib/api';
import { inr } from '../../lib/format';
import { LANGS, useT } from '../../lib/i18n';
import { LEGAL, WEB_BASE, openLink } from '../../lib/legal';
import { shareOnWhatsApp } from '../../lib/share';
import { useSession, openLogin } from '../../lib/session';
import { M, R, T } from '../../lib/theme';
import type { VoteReason } from '../../lib/reasons';
import type { FeedItem, Outcome, Verdict } from '../../lib/types';
import { useTabSpace } from '../../lib/tabSpace';

/**
 * Profile (renamed from My requests, 1 Dec): money saved, your account, and two lists: Results (arzi you
 * voted on that are still open, then everyone's closed arzi; moved here from the old feed) and your own
 * requests. Someone who has never posted starts on Results.
 */
type Tab = 'results' | 'mine';
type Row = FeedItem | { header: string; id: string };
export default function Mine() {
  const tabSpace = useTabSpace();
  const { user, setUser } = useSession();
  const { t, lang, setLang } = useT();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [items, setItems] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [hiddenCount, setHiddenCount] = useState<number | null>(null); // admins only
  const [tab, setTab] = useState<Tab | null>(null);
  const [voted, setVoted] = useState<FeedItem[]>([]);
  const [closed, setClosed] = useState<FeedItem[]>([]);
  const [banned, setBanned] = useState<Set<string>>(new Set()); // admins only

  const load = useCallback(async () => {
    setLoading(true);
    if (user.isAdmin) adminHiddenArzi().then((r) => setHiddenCount(r.items.length), () => setHiddenCount(null));
    try {
      setErr(null);
      const [mineRows, open, done, bannedIds] = await Promise.all([
        api.mine(),
        api.feed('open'),
        api.feed('closed'),
        user.isAdmin ? api.adminBannedIds().catch(() => [] as string[]) : Promise.resolve([] as string[]),
      ]);
      const bannedSet = new Set(bannedIds);
      // Admins: hidden arzi and banned people's arzi live on their own page.
      const keep = (rows: FeedItem[]) => (user.isAdmin ? rows.filter((r) => !r.hidden && !bannedSet.has(r.user_id)) : rows);
      setItems(mineRows);
      setVoted(keep(open).filter((r) => r.my_vote && r.user_id !== user.id));
      setClosed(keep(done));
      setBanned(bannedSet);
      setTab((x) => x ?? (mineRows.length ? 'mine' : 'results'));
    } catch (e: any) {
      setErr(friendly(e, t));
      setTab((x) => x ?? 'mine');
    } finally {
      setLoading(false);
    }
  }, [user.isAdmin, user.id]);

  // Changing a vote on an arzi that's still open.
  const changeVote = async (id: string, v: Verdict, reason: VoteReason) => {
    try {
      await api.vote(id, v, reason);
    } catch (e: any) {
      setErr(friendly(e, t));
    }
    load();
  };

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const decide = async (id: string, o: Outcome) => {
    setItems((xs) => xs.map((x) => (x.id === id ? { ...x, outcome: o } : x)));
    try {
      await api.setOutcome(id, o);
      refreshMine().catch(() => {}); // the savings bar on the feed
    } catch (e: any) {
      setErr(friendly(e, t));
      load();
    }
  };

  const deleteAccount = async () => {
    try {
      setUser(await api.deleteAccount());
      setConfirmDelete(false);
      load();
    } catch (e: any) {
      setErr(friendly(e, t));
    }
  };

  // This phone only: the account stays, and the same email or Google brings everything back.
  // A shared phone shouldn't keep the last person's half-written arzi either.
  const [loggingOut, setLoggingOut] = useState(false);
  const logOut = async () => {
    setLoggingOut(true);
    try {
      await AsyncStorage.multiRemove(['rz.newDraft', 'rz.postAfterLogin']).catch(() => {});
      const guest = await api.signOut();
      forgetMine();
      setItems([]);
      setUser(guest);
      router.replace('/');
    } catch (e: any) {
      setErr(friendly(e, t));
    } finally {
      setLoggingOut(false);
    }
  };

  const rows: Row[] =
    tab === 'results'
      ? [
          ...(voted.length ? [{ header: t('feed.votedHeader', { n: voted.length }), id: 'h-voted' }, ...voted] : []),
          ...(closed.length ? [{ header: t('feed.tabResults'), id: 'h-closed' }, ...closed] : []),
        ]
      : items;

  const saved = items.filter((x) => x.outcome === 'skipped').reduce((a, x) => a + x.price_inr, 0);
  const skipped = items.filter((x) => x.outcome === 'skipped').length;

  return (
    <FlatList
      testID="mine-page"
      data={tab ? rows : []}
      keyExtractor={(x) => x.id}
      contentContainerStyle={[s.list, { paddingBottom: tabSpace }]}
      refreshing={loading}
      onRefresh={load}
      ListHeaderComponent={
        <View style={s.hero}>
          <Text style={s.heroLabel}>{t('mine.saved')}</Text>
          <Text style={s.heroAmt}>{inr(saved)}</Text>
          {user.handle ? <Text style={s.heroSub}>{t('mine.stats', { handle: user.handle, n: items.length, k: skipped })}</Text> : null}
          {saved === 0 ? <Text style={s.heroSub}>{t('save.how')}</Text> : null}
          <View style={s.heroBtns}>
            <Button label={t('save.post')} icon={CirclePlus} onPress={() => router.push('/new')} testID="mine-post" />
            {saved > 0 ? (
              <Button
                label={t('mine.shareSavings')}
                icon={MessageCircle}
                colors={{ bg: M.whatsapp, fg: '#FFFFFF' }}
                onPress={() => shareOnWhatsApp(t('share.savings', { amt: inr(saved), link: `${WEB_BASE}/?src=wa` }))}
              />
            ) : null}
          </View>
          {err ? <Text style={s.err}>{err}</Text> : null}
          {isDemo ? <Text style={s.demo}>{t('feed.demo')}</Text> : null}
          {tab ? (
            <View style={{ marginTop: 18 }}>
              <Segmented
                options={[
                  { value: 'results' as Tab, label: t('feed.tabResults') },
                  { value: 'mine' as Tab, label: t('mine.tabMine') },
                ]}
                value={tab}
                onChange={setTab}
              />
            </View>
          ) : null}
        </View>
      }
      ListFooterComponent={
        <View style={s.account}>
          {user.isAdmin ? (
            <Pressable onPress={() => router.push('/hidden')} accessibilityRole="button">
              <IconText icon={EyeOff} color={M.onSurfaceVariant} style={s.accT}>{t('admin.hiddenLink', { n: hiddenCount ?? '…' })}</IconText>
            </Pressable>
          ) : null}
          {user.email ? (
            <View style={{ gap: 10, alignItems: 'flex-start' }}>
              <IconText icon={BadgeCheck} color={M.yes} style={s.accT}>{t('mine.verified', { email: user.email })}</IconText>
              <Button label={t('mine.logout')} variant="outlined" icon={LogOut} onPress={logOut} disabled={loggingOut} testID="logout" />
            </View>
          ) : (
            <Button label={t('mine.verify')} size="lg" block onPress={() => openLogin()} />
          )}
          <View style={{ gap: 8 }}>
            <Text style={s.accT}>{t('mine.language')} · भाषा</Text>
            <Segmented options={LANGS.map((l) => ({ value: l.id, label: l.label }))} value={lang} onChange={setLang} />
          </View>
          <InstallHint android={user.isAdmin} />
          <View style={{ flexDirection: 'row', gap: 16, flexWrap: 'wrap' }}>
            <Text style={s.legalLink} onPress={() => openLink(LEGAL.terms)}>{t('legal.terms')}</Text>
            <Text style={s.legalLink} onPress={() => openLink(LEGAL.privacy)}>{t('legal.privacy')}</Text>
            <Text style={s.legalLink} onPress={() => openLink(LEGAL.grievance)}>{t('legal.contact')}</Text>
          </View>
          {!confirmDelete ? (
            <Pressable onPress={() => setConfirmDelete(true)}>
              <Text style={s.del}>{t('mine.delete')}</Text>
            </Pressable>
          ) : (
            <View style={{ gap: 8 }}>
              <Text style={s.accT}>{t('mine.deleteConfirm')}</Text>
              <View style={{ flexDirection: 'row', gap: 16 }}>
                <Pressable onPress={deleteAccount}>
                  <Text style={[s.del, { fontWeight: '700' }]}>{t('mine.deleteYes')}</Text>
                </Pressable>
                <Pressable onPress={() => setConfirmDelete(false)}>
                  <Text style={s.accT}>{t('mine.deleteNo')}</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      }
      ListEmptyComponent={loading || !tab ? undefined : <Text style={s.empty}>{t(tab === 'mine' ? 'mine.empty' : 'feed.emptyResults')}</Text>}
      renderItem={({ item }) =>
        'header' in item ? (
          <Text style={s.sectionH}>{item.header}</Text>
        ) : tab === 'results' ? (
          <RequestCard r={item} meId={user.id} onVote={changeVote} onPress={() => router.push(`/request/${item.id}`)} authorBanned={banned.has(item.user_id)} />
        ) : (
        <View style={{ gap: 8 }}>
          <RequestCard r={item} meId={user.id} onPress={() => router.push(`/request/${item.id}`)} />
          {!item.outcome ? (
            <View style={s.decide}>
              <Text style={s.decideQ}>{t('mine.decideQ')}</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button label={t('mine.skip')} icon={PartyPopper} size="sm" colors={{ bg: M.yesContainer, fg: M.onYesContainer }} onPress={() => decide(item.id, 'skipped')} />
                <Button label={t('mine.bought')} icon={ShoppingBag} size="sm" colors={{ bg: M.surfaceContainerLowest, fg: M.onSurface, border: M.outlineVariant }} onPress={() => decide(item.id, 'bought')} />
              </View>
            </View>
          ) : null}
        </View>
        )
      }
    />
  );
}

const s = StyleSheet.create({
  list: { padding: 16, gap: 14 },
  hero: { backgroundColor: M.primaryContainer, borderRadius: R.xl, padding: 24, marginBottom: 4 },
  heroLabel: { ...T.labelLarge, color: M.onPrimaryContainer, opacity: 0.85 },
  heroAmt: { ...T.display, fontSize: 40, lineHeight: 48, color: M.onPrimaryContainer, marginTop: 2 },
  heroSub: { ...T.bodySmall, color: M.onPrimaryContainer, opacity: 0.8, marginTop: 4 },
  heroBtns: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  err: { ...T.body, color: M.no, marginTop: 6 },
  empty: { ...T.body, textAlign: 'center', color: M.onSurfaceVariant, marginTop: 30 },
  sectionH: { ...T.titleMedium, color: M.onSurface, marginTop: 8 },
  demo: { ...T.labelMedium, color: M.onPrimaryContainer, marginTop: 10, opacity: 0.8 },
  decide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, flexWrap: 'wrap', gap: 8 },
  decideQ: { ...T.titleSmall, fontSize: 13, color: M.onSurfaceVariant },
  account: { marginTop: 16, gap: 16, paddingHorizontal: 4, paddingBottom: 24 },
  accT: { ...T.bodySmall, color: M.onSurfaceVariant },
  legalLink: { ...T.labelLarge, fontSize: 13, color: M.primary },
  del: { ...T.labelLarge, fontSize: 13, fontWeight: '500', color: M.no },
});
