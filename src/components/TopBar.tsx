import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { inr } from '../lib/format';
import { useT } from '../lib/i18n';
import { useSavings } from '../lib/savings';
import { M, R, T } from '../lib/theme';
import { CirclePlus } from './Icon';
import { LanguageButton } from './LanguageButton';
import { BagMark, isDevSite } from './Logo';
import { Button } from './ui';

/**
 * One row on top of Feed and New request (2 Dec, Arpit: the logo row and the savings row merged, so the
 * cards get the room): the bag, how much you've saved (tap: Profile), Post (Feed only), language.
 */
export function TopBar({ post }: { post?: boolean }) {
  const { t } = useT();
  const saved = useSavings();
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.bar, { paddingTop: insets.top }]} testID="top-bar">
      <View style={s.row}>
        <Pressable
          onPress={() => router.push('/mine')}
          style={s.left}
          accessibilityRole="button"
          accessibilityLabel={`${t('mine.saved')} ${inr(saved)}`}
          testID="savings-header"
        >
          <BagMark size={36} />
          <View style={{ flexShrink: 1 }}>
            <Text style={s.label} numberOfLines={1}>
              {t('mine.saved')}
              {isDevSite ? <Text style={s.dev}> DEV</Text> : null}
            </Text>
            <Text style={s.amt} numberOfLines={1}>
              {inr(saved)}
            </Text>
          </View>
        </Pressable>
        <View style={s.right}>
          {post ? (
            <Button
              label={t('save.postShort')}
              icon={CirclePlus}
              onPress={() => router.push('/new')}
              colors={{ bg: M.post, fg: M.onPost }}
              style={s.post}
              hitSlop={8}
              testID="post-button"
            />
          ) : null}
          <LanguageButton />
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  bar: { backgroundColor: M.topBar },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingLeft: 16, gap: 8 },
  left: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1, flexGrow: 1 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  label: { ...T.labelMedium, color: M.onTopBarVariant },
  dev: { fontSize: 10, fontWeight: '800', color: M.onTopBarVariant, letterSpacing: 0.5 },
  amt: { ...T.titleLarge, fontWeight: '800', color: M.topBarAccent, lineHeight: 24 },
  post: { minHeight: 40, paddingHorizontal: 14, borderRadius: R.full },
});
