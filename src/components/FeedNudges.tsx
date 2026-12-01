import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useT } from '../lib/i18n';
import { M, T } from '../lib/theme';
import type { FeedItem, Outcome } from '../lib/types';
import { verdictOf } from '../lib/verdict';
import { CircleCheck, CirclePlus, IconText, PartyPopper, ShoppingBag } from './Icon';
import { Button, Card } from './ui';
import { track } from '../lib/track';

/**
 * "Voting closed on X: 72% said Skip it. Did you buy it?" A card in the deck (1 Dec), for the person who
 * posted. Asked once per arzi on this device; also answerable in My requests.
 */
export function DecideCard({ r, onAnswer }: { r: FeedItem; onAnswer: (o: Outcome | null) => void }) {
  const { t } = useT();
  const v = verdictOf(r);
  return (
    <View style={s.box} testID="decide-card">
      <Text style={s.head}>{t('decide.title', { item: r.item })}</Text>
      {v.total ? (
        <Text style={[s.verdict, { color: v.side === 'approve' ? M.yes : M.no }]}>
          {v.pct}% {t('rc.said', { side: t(v.side === 'approve' ? 'card.yes' : 'card.no') })}
        </Text>
      ) : null}
      <Text style={s.ask}>{t('decide.ask')}</Text>
      <View style={s.col}>
        <Button label={t('mine.skip')} icon={PartyPopper} size="lg" block colors={{ bg: M.yes, fg: M.onYes }} onPress={() => onAnswer('skipped')} />
        <Button label={t('mine.bought')} icon={ShoppingBag} size="lg" block colors={{ bg: M.surfaceContainerLowest, fg: M.onSurface, border: M.outline }} onPress={() => onAnswer('bought')} />
        <Button label={t('decide.later')} variant="text" size="lg" block colors={{ bg: 'transparent', fg: M.onSurfaceVariant }} onPress={() => onAnswer(null)} testID="decide-later" />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  box: { flex: 1, justifyContent: 'center', gap: 8 },
  head: { ...T.headline, color: M.onSurface },
  verdict: { ...T.titleLarge, fontWeight: '800' },
  ask: { ...T.bodyLarge, color: M.onSurfaceVariant },
  col: { gap: 10, marginTop: 16 },
});

/** Right after voting on an arzi page: keep going, or ask about your own purchase. */
export function NextCard({ onMore }: { onMore: () => void }) {
  const { t } = useT();
  return (
    <Card variant="filled" testID="next-card" style={{ gap: 10 }}>
      <IconText icon={CircleCheck} size={18} color={M.yes} style={{ ...T.titleSmall, color: M.onSurface }}>
        {t('next.done')}
      </IconText>
      <Button label={t('next.more')} size="lg" block onPress={() => { track('next_card', { action: 'more' }); onMore(); }} testID="next-more" />
      <Button label={t('next.post')} icon={CirclePlus} variant="outlined" size="lg" block onPress={() => { track('next_card', { action: 'post' }); router.push('/new'); }} testID="next-post" />
    </Card>
  );
}
