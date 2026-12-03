/** Website: the dark/light choice lives in the browser; a reload redraws every screen in it. */
const KEY = 'rz.theme';
export const canStoreTheme = typeof window !== 'undefined' && typeof localStorage !== 'undefined';
export function readTheme(): string | null {
  try {
    return canStoreTheme ? localStorage.getItem(KEY) : null;
  } catch {
    return null;
  }
}
export function saveThemeAndReload(next: string) {
  try {
    localStorage.setItem(KEY, next);
  } catch {
    return;
  }
  window.location.reload();
}
