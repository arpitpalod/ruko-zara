import { reloadAppAsync } from 'expo';
import { File, Paths } from 'expo-file-system';

/**
 * Android app (4 Dec, Arpit): the dark/light choice in a small file the app can read before any screen is
 * drawn (styles are made when the app starts; the usual app storage can only be read later). Switching
 * restarts the app's screens, like the website's reload.
 */
export const canStoreTheme = true;
const file = () => new File(Paths.document, 'rz-theme.txt');
export function readTheme(): string | null {
  try {
    const f = file();
    return f.exists ? f.textSync().trim() : null;
  } catch {
    return null;
  }
}
export function saveThemeAndReload(next: string) {
  try {
    const f = file();
    if (!f.exists) f.create();
    f.writeSync(next);
  } catch {
    return;
  }
  reloadAppAsync('theme').catch(() => {});
}
