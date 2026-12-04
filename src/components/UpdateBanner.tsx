import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useT } from '../lib/i18n';
import { ANDROID_APK, openLink } from '../lib/legal';
import { useUser } from '../lib/session';
import { M, R, T } from '../lib/theme';
import { type UpdateKind, checkUpdate } from '../lib/version';
import { track } from '../lib/track';

/**
 * Android: "New version ready — tap to update" when a newer APK has been published.
 * Once the download is signed with our own key (instead of the public test key), older installs can't just
 * update: the banner says to uninstall and install, and tells guests to verify their email first so their
 * votes and arzi come with them.
 */
export function UpdateBanner() {
  const { t } = useT();
  const user = useUser();
  const [kind, setKind] = useState<UpdateKind>('none');

  useEffect(() => {
    let alive = true;
    checkUpdate().then((k) => alive && setKind(k));
    return () => {
      alive = false;
    };
  }, []);

  if (kind === 'none') return null;
  if (kind === 'update') {
    return (
      <Pressable onPress={() => (track('update_tap'), openLink(ANDROID_APK))} style={s.box}>
        <Text style={s.t}>{t('update.available')}</Text>
      </Pressable>
    );
  }
  return (
    <View style={s.box} testID="update-reinstall">
      <Text style={s.t}>{t('update.reinstall')}</Text>
      {!user.email ? <Text style={s.sub}>{t('update.reinstallGuest')}</Text> : null}
      <Text style={s.sub}>{t('update.reinstallSteps')}</Text>
      <Pressable onPress={() => (track('update_tap'), openLink(ANDROID_APK))} style={s.btn} accessibilityRole="button">
        <Text style={s.btnT}>{t('update.download')}</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  box: { backgroundColor: M.primary, borderRadius: R.lg, paddingHorizontal: 16, paddingVertical: 12, gap: 6 },
  t: { ...T.labelLarge, color: M.onPrimary },
  sub: { ...T.body, color: M.onPrimary },
  btn: { alignSelf: 'flex-start', backgroundColor: M.onPrimary, borderRadius: R.full, paddingHorizontal: 16, paddingVertical: 8, marginTop: 4 },
  btnT: { ...T.labelLarge, color: M.primary },
});
