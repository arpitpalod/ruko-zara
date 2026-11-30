import { Platform } from 'react-native';
import { ANDROID_APK } from './legal';

/**
 * Android installs come from a download link, not a store, so the app tells people when a newer build exists.
 * Each build stamps its time (EXPO_PUBLIC_APP_BUILD) into the app and publishes the same number in version.json
 * next to the APK.
 */
export const APP_BUILD = Number(process.env.EXPO_PUBLIC_APP_BUILD || 0);
export const VERSION_URL = ANDROID_APK.replace(/[^/]+$/, 'version.json');

export const isNewer = (remote: unknown, local: number) => typeof remote === 'number' && local > 0 && remote > local;

/**
 * Signed with our own key (from the key change, 30 Nov on). Builds before it used the public React Native test
 * key, and Android won't update an app with one signed by a different key: those phones need a fresh install.
 */
export const OWN_KEY = process.env.EXPO_PUBLIC_OWN_KEY === '1';

export type UpdateKind = 'none' | 'update' | 'reinstall';

/** What the banner should say, from version.json (`key`: "own" once the published APK uses our key). */
export function updateKind(v: { build?: unknown; key?: unknown } | null | undefined, local: number, ownKey: boolean): UpdateKind {
  if (!isNewer(v?.build, local)) return 'none';
  return v?.key === 'own' && !ownKey ? 'reinstall' : 'update';
}

/** Whether a newer Android build is out, and whether it needs a fresh install. Never throws; 'none' on web, dev builds or no internet. */
export async function checkUpdate(): Promise<UpdateKind> {
  if (Platform.OS !== 'android' || !APP_BUILD) return 'none';
  try {
    const res = await fetch(`${VERSION_URL}?t=${Date.now()}`, { headers: { 'Cache-Control': 'no-cache' } });
    if (!res.ok) return 'none';
    return updateKind(await res.json(), APP_BUILD, OWN_KEY);
  } catch {
    return 'none';
  }
}
