import type { TextStyle, ViewStyle } from 'react-native';

/**
 * Material 3 colour roles, made from the brand orange (#E8590C) with Google's colour tools, then
 * tuned so every text colour passes WCAG AA on its background. Page and grouped boxes: "Saffron + Chai"
 * (2 Dec, Arpit picked it from 9 looks on dev): the logo's orange on a warm stone page, so the white cards
 * stand out. Buy it / Skip it get their own
 * green and red roles (Material has no "success" colour).
 */
export const M = {
  brand: '#E8590C', // the logo tile and the shared result card only: too light for white text
  primary: '#C74800',
  onPrimary: '#FFFFFF',
  primaryContainer: '#FFE2CF',
  onPrimaryContainer: '#5C1F00',
  secondaryContainer: '#E7DDD2',
  onSecondaryContainer: '#2A170F',
  surface: '#F3EEE8',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#EDE5DC',
  surfaceContainer: '#E7DDD2',
  surfaceContainerHigh: '#E1D5C8',
  surfaceContainerHighest: '#DACCBE',
  onSurface: '#231A16',
  onSurfaceVariant: '#53433E',
  outline: '#85736D',
  outlineVariant: '#D6C8BA',
  inverseSurface: '#382E2A',
  inverseOnSurface: '#FFEDE7',
  yes: '#2C6A3B',
  onYes: '#FFFFFF',
  yesContainer: '#CDEFD0',
  onYesContainer: '#0F5226',
  no: '#BA1A1A',
  onNo: '#FFFFFF',
  noContainer: '#FFDAD6',
  onNoContainer: '#93000A',
  whatsapp: '#156D33', // WhatsApp's green, darkened until white text on it is readable
  scrim: 'rgba(0,0,0,0.6)',
  // The one bar on top (logo, savings, Post, language) and the screen headers.
  topBar: '#F3EEE8',
  onTopBar: '#231A16',
  onTopBarVariant: '#53433E',
  topBarOutline: '#D6C8BA',
  topBarAccent: '#C74800', // the savings amount
  post: '#C74800',
  onPost: '#FFFFFF',
  photoBg: '#FFFFFF',
};

/**
 * Dark colours (3 Dec, Arpit: "both dark and light", a switch next to the language). Warm charcoal like
 * Tinder's dark cards: near-black page, dark grey cards with lighter boxes inside, the orange lightened so
 * it reads on dark. Website only for now: the choice is kept in the browser and read before any style is
 * made; switching reloads the page. (The Android app has no synchronous storage to read it from at start.)
 */
const DARK: Partial<Record<keyof typeof M, string>> = {
  primary: '#FF9E5E', onPrimary: '#3A1500', primaryContainer: '#5B2A0E', onPrimaryContainer: '#FFDCC8',
  secondaryContainer: '#3A3430', onSecondaryContainer: '#F1E4DC',
  surface: '#141110', surfaceContainerLowest: '#26211F', surfaceContainerLow: '#332D29', surfaceContainer: '#1D1917',
  surfaceContainerHigh: '#3A3430', surfaceContainerHighest: '#453E39',
  onSurface: '#F3EEE8', onSurfaceVariant: '#C9BDB4', outline: '#968A82', outlineVariant: '#4A423D',
  inverseSurface: '#EDE6E1', inverseOnSurface: '#2A2522',
  yes: '#5DBE78', onYes: '#00210B', yesContainer: '#1D4729', onYesContainer: '#B4EFC2',
  no: '#FF7B72', onNo: '#410002', noContainer: '#5E1B17', onNoContainer: '#FFDAD5',
  topBar: '#141110', onTopBar: '#F3EEE8', onTopBarVariant: '#C9BDB4', topBarOutline: '#4A423D', topBarAccent: '#FF9E5E',
  post: '#FF9E5E', onPost: '#3A1500', photoBg: '#26211F',
};
export type ThemeName = 'light' | 'dark';
const THEME_KEY = 'rz.theme';
/** Dark/light switch: offered where the choice can be kept (the website). */
export const canSwitchTheme = typeof window !== 'undefined' && typeof document !== 'undefined' && typeof localStorage !== 'undefined';
function pickTheme(): ThemeName {
  if (!canSwitchTheme) return 'light';
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}
export const THEME: ThemeName = pickTheme();
/** Keep the choice and reload, so every screen is drawn in the new colours. */
export function setTheme(next: ThemeName) {
  if (!canSwitchTheme) return;
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    return;
  }
  window.location.reload();
}

/** Material 3 type scale (system font: Roboto on Android, San Francisco on iPhone). */
export const T = {
  display: { fontSize: 34, lineHeight: 42, fontWeight: '700' },
  headline: { fontSize: 24, lineHeight: 32, fontWeight: '600' },
  titleLarge: { fontSize: 20, lineHeight: 28, fontWeight: '600' },
  titleMedium: { fontSize: 17, lineHeight: 24, fontWeight: '600' },
  titleSmall: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  bodyLarge: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' },
  bodySmall: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  labelLarge: { fontSize: 14, lineHeight: 20, fontWeight: '600', letterSpacing: 0.1 },
  labelMedium: { fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: 0.3 },
} satisfies Record<string, TextStyle>;

/** Material 3 corner sizes. */
export const R = { xs: 4, sm: 8, md: 12, lg: 16, xl: 28, full: 999 };

/** Material 3 elevation, as soft warm shadows. */
export const E = {
  1: { boxShadow: '0px 1px 2px rgba(50,30,15,0.16), 0px 1px 3px 1px rgba(50,30,15,0.08)' },
  2: { boxShadow: '0px 1px 2px rgba(50,30,15,0.18), 0px 3px 8px 2px rgba(50,30,15,0.1)' },
  3: { boxShadow: '0px 6px 14px 4px rgba(50,30,15,0.12), 0px 2px 4px rgba(50,30,15,0.2)' },
} satisfies Record<number, ViewStyle>;

if (THEME === 'dark') {
  Object.assign(M, DARK);
  E[1] = { boxShadow: '0px 1px 2px rgba(0,0,0,0.5), 0px 1px 3px 1px rgba(0,0,0,0.3)' };
  E[2] = { boxShadow: '0px 1px 2px rgba(0,0,0,0.55), 0px 3px 8px 2px rgba(0,0,0,0.35)' };
  E[3] = { boxShadow: '0px 6px 14px 4px rgba(0,0,0,0.45), 0px 2px 4px rgba(0,0,0,0.55)' };
  document.body.style.backgroundColor = M.surface;
  document.documentElement.style.colorScheme = 'dark';
}
