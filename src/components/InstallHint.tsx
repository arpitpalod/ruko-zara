import { Platform, Pressable, StyleSheet, Text } from 'react-native';
import { useT } from '../lib/i18n';
import { ANDROID_APK, openLink } from '../lib/legal';
import { M, T } from '../lib/theme';
import { track } from '../lib/track';

/**
 * Web only: Android visitors get the app download link; iPhone visitors get the Add-to-Home-Screen tip.
 * `android` (admins, 3 Dec: Arpit works from an iPhone and wants the link on his Profile) shows the link on
 * every device, to copy or share.
 */
export function InstallHint({ android = false }: { android?: boolean }) {
  const { t } = useT();
  if (Platform.OS !== 'web' || typeof navigator === 'undefined') return null;
  const ua = navigator.userAgent || '';
  const iOS = /iPhone|iPad|iPod/i.test(ua);
  const standalone = typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches;
  const link = (
    <Pressable
      onPress={() => {
        track('install_tap', { where: 'profile' });
        openLink(ANDROID_APK);
      }}
      style={s.box}
      accessibilityRole="link"
      testID="android-link"
    >
      <Text style={s.link}>{t('web.android')}</Text>
    </Pressable>
  );
  if (standalone) return android ? link : null; // already opened from the Home Screen
  if (!iOS) return link;
  return (
    <>
      <Text style={[s.box, s.tip]}>{t('web.ios')}</Text>
      {android ? link : null}
    </>
  );
}

const s = StyleSheet.create({
  box: { paddingVertical: 2 },
  tip: { ...T.bodySmall, color: M.onSurfaceVariant },
  link: { ...T.labelLarge, color: M.primary },
});
