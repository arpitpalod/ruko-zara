import { Globe, IconText, Moon, Sun } from './Icon';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { LANGS, useT } from '../lib/i18n';
import { canSwitchTheme, E, M, R, setTheme, T, THEME } from '../lib/theme';
import { flushSoon, track } from '../lib/track';

/**
 * Dark / light switch (3 Dec, Arpit: "a toggle on top like language"). Shows where you'd go: a moon in
 * light mode, a sun in dark mode. Website only (see theme.ts).
 */
function ThemeButton() {
  const { t } = useT();
  if (!canSwitchTheme) return null;
  const dark = THEME === 'dark';
  const I = dark ? Sun : Moon;
  return (
    <Pressable
      onPress={() => {
        track('theme_switch', { to: dark ? 'light' : 'dark' });
        void flushSoon().finally(() => setTheme(dark ? 'light' : 'dark')); // the switch reloads
      }}
      style={s.round}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={t(dark ? 'theme.toLight' : 'theme.toDark')}
      testID="theme-toggle"
    >
      <I size={18} color={M.onTopBarVariant} />
    </Pressable>
  );
}

/** Header buttons: dark/light, then the current language (switch from any screen). */
export function LanguageButton() {
  return (
    <View style={s.both}>
      <ThemeButton />
      <LanguagePill />
    </View>
  );
}

function LanguagePill() {
  const { lang, setLang } = useT();
  const [open, setOpen] = useState(false);
  const current = LANGS.find((l) => l.id === lang) ?? LANGS[0];

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        style={s.pill}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Change language / भाषा बदलें"
      >
        <IconText icon={Globe} size={16} color={M.onTopBarVariant} style={s.pillT}>{current.short}</IconText>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={s.backdrop} onPress={() => setOpen(false)}>
          <View style={s.sheet}>
            <Text style={s.title}>Language · भाषा</Text>
            {LANGS.map((l) => (
              <Pressable
                key={l.id}
                onPress={() => {
                  setLang(l.id);
                  setOpen(false);
                }}
                style={({ pressed }) => [s.option, pressed && { backgroundColor: M.surfaceContainerHighest }]}
                accessibilityRole="radio"
                accessibilityState={{ checked: l.id === lang }}
              >
                <View style={[s.radio, l.id === lang && s.radioOn]}>{l.id === lang ? <View style={s.dot} /> : null}</View>
                <Text style={s.optionT}>{l.label}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  both: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  round: { width: 38, height: 38, borderRadius: R.full, borderWidth: 1, borderColor: M.topBarOutline, alignItems: 'center', justifyContent: 'center' },
  // Material assist chip
  pill: { marginRight: 12, paddingHorizontal: 10, minHeight: 32, justifyContent: 'center', borderRadius: R.sm, borderWidth: 1, borderColor: M.topBarOutline },
  pillT: { ...T.labelLarge, color: M.onTopBarVariant },
  // Material dialog with a radio list
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.32)', justifyContent: 'center', padding: 32 },
  sheet: { backgroundColor: M.surfaceContainerHigh, borderRadius: R.xl, paddingVertical: 20, paddingHorizontal: 12, gap: 2, ...E[3] },
  title: { ...T.headline, color: M.onSurface, paddingHorizontal: 12, marginBottom: 10 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 52, paddingHorizontal: 12, borderRadius: R.full },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: M.onSurfaceVariant, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: M.primary },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: M.primary },
  optionT: { ...T.bodyLarge, color: M.onSurface },
});
