import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { inr } from '../lib/format';
import { useT } from '../lib/i18n';
import { useSavings } from '../lib/savings';
import { M, T } from '../lib/theme';
import { LanguageButton } from './LanguageButton';
import { BagMark, isDevSite } from './Logo';

/**
 * One row on top of Feed and New request (2 Dec, Arpit: the logo row and the savings row merged, so the
 * cards get the room): the bag, how much you've saved (tap: Profile), dark/light, language. No Post button
 * since 5 Dec (Arpit: "we already have one button down there", the ⊕ tab).
 */
export function TopBar() {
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
});
