import type { TextStyle, ViewStyle } from 'react-native';

/**
 * Material 3 colour roles, made from the brand orange (#E8590C) with Google's colour tools, then
 * tuned so every text colour passes WCAG AA on its background. Buy it / Skip it get their own
 * green and red roles (Material has no "success" colour).
 */
export const M = {
  brand: '#E8590C', // the logo tile and the shared result card only: too light for white text
  primary: '#C74800',
  onPrimary: '#FFFFFF',
  primaryContainer: '#FFDBCE',
  onPrimaryContainer: '#5C1F00',
  secondaryContainer: '#F3DED6',
  onSecondaryContainer: '#2A170F',
  surface: '#FFF8F6',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#FFF1EC',
  surfaceContainer: '#FCEAE4',
  surfaceContainerHigh: '#F6E4DE',
  surfaceContainerHighest: '#F1DFD9',
  onSurface: '#231A16',
  onSurfaceVariant: '#53433E',
  outline: '#85736D',
  outlineVariant: '#D8C2BA',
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
  topBar: '#FFF8F6',
  onTopBar: '#231A16',
  onTopBarVariant: '#53433E',
  topBarOutline: '#D8C2BA',
  topBarAccent: '#C74800', // the savings amount
  post: '#C74800',
  onPost: '#FFFFFF',
  photoBg: '#FFFFFF',
};

/**
 * Three looks to choose from on the dev site (2 Dec), each a full set of colours:
 *   ?look=saffron  warm and clean, the current orange without the pink tint
 *   ?look=night    dark: the cards are the only bright thing, saffron accents
 *   ?look=peacock  cool sea-green page under a deep peacock bar, marigold for the money
 * Read once at start-up (web, dev site only) and kept for the tab; the live app keeps the colours above.
 */
type Colours = Partial<Record<keyof typeof M, string>>;
const LOOKS: Record<string, { m: Colours; shadow: string }> = {
  saffron: {
    shadow: '35,26,22',
    m: {
      surface: '#FAF6F2', surfaceContainerLowest: '#FFFFFF', surfaceContainerLow: '#F5EEE8', surfaceContainer: '#F0E7E0',
      surfaceContainerHigh: '#EBE1D9', surfaceContainerHighest: '#E5D9D0', secondaryContainer: '#EFE3D9',
      primaryContainer: '#FFE2CF', outlineVariant: '#DED0C5',
      topBar: '#FAF6F2', topBarOutline: '#DED0C5', topBarAccent: '#C74800',
    },
  },
  night: {
    shadow: '0,0,0',
    m: {
      primary: '#FF9E5E', onPrimary: '#3A1500', primaryContainer: '#5B2A0E', onPrimaryContainer: '#FFDCC8',
      secondaryContainer: '#3A3341', onSecondaryContainer: '#F1E4EC',
      surface: '#15131B', surfaceContainerLowest: '#24212C', surfaceContainerLow: '#1B1922', surfaceContainer: '#1E1B26',
      surfaceContainerHigh: '#2B2734', surfaceContainerHighest: '#35303F',
      onSurface: '#F3EEF1', onSurfaceVariant: '#CBC2CD', outline: '#958C99', outlineVariant: '#433D4C',
      inverseSurface: '#EDE6EA', inverseOnSurface: '#2A2530',
      yes: '#5DBE78', onYes: '#00210B', yesContainer: '#1D4729', onYesContainer: '#B4EFC2',
      no: '#FF7B72', onNo: '#410002', noContainer: '#5E1B17', onNoContainer: '#FFDAD5',
      topBar: '#15131B', onTopBar: '#F3EEF1', onTopBarVariant: '#CBC2CD', topBarOutline: '#433D4C', topBarAccent: '#FF9E5E',
      post: '#FF9E5E', onPost: '#3A1500', photoBg: '#24212C',
    },
  },
  peacock: {
    shadow: '8,40,44',
    m: {
      primary: '#0A6973', onPrimary: '#FFFFFF', primaryContainer: '#C6EBEC', onPrimaryContainer: '#00363B',
      secondaryContainer: '#D3E6E3', onSecondaryContainer: '#0F2826',
      surface: '#EDF4F3', surfaceContainerLowest: '#FFFFFF', surfaceContainerLow: '#E5EFED', surfaceContainer: '#DCE9E7',
      surfaceContainerHigh: '#D4E3E1', surfaceContainerHighest: '#CADCD9',
      onSurface: '#13201F', onSurfaceVariant: '#3C4F4C', outline: '#6B7F7C', outlineVariant: '#BACDCA',
      topBar: '#0B4A52', onTopBar: '#FFFFFF', onTopBarVariant: '#CDE6E7', topBarOutline: 'rgba(255,255,255,0.4)', topBarAccent: '#FFC857',
      post: '#FFC857', onPost: '#3A2600',
    },
  },
};

function pickLook(): string | null {
  if (process.env.EXPO_PUBLIC_APP_ENV !== 'dev' || typeof window === 'undefined' || typeof document === 'undefined') return null;
  try {
    const asked = new URLSearchParams(window.location.search).get('look');
    if (asked && LOOKS[asked]) sessionStorage.setItem('look', asked);
    const look = asked && LOOKS[asked] ? asked : sessionStorage.getItem('look');
    return look && LOOKS[look] ? look : null;
  } catch {
    return null;
  }
}
export const LOOK = pickLook();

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
  1: { boxShadow: '0px 1px 2px rgba(35,26,22,0.14), 0px 1px 3px 1px rgba(35,26,22,0.07)' },
  2: { boxShadow: '0px 1px 2px rgba(35,26,22,0.16), 0px 2px 6px 2px rgba(35,26,22,0.08)' },
  3: { boxShadow: '0px 4px 8px 3px rgba(35,26,22,0.10), 0px 1px 3px rgba(35,26,22,0.18)' },
} satisfies Record<number, ViewStyle>;

if (LOOK) {
  const { m, shadow } = LOOKS[LOOK];
  Object.assign(M, m);
  const c = (a: number) => `rgba(${shadow},${a})`;
  E[1] = { boxShadow: `0px 1px 2px ${c(0.16)}, 0px 1px 3px 1px ${c(0.08)}` };
  E[2] = { boxShadow: `0px 1px 2px ${c(0.18)}, 0px 3px 8px 2px ${c(0.1)}` };
  E[3] = { boxShadow: `0px 6px 14px 4px ${c(0.12)}, 0px 2px 4px ${c(0.2)}` };
  document.body.style.backgroundColor = M.surface;
}
