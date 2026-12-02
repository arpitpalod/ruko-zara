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
 * Looks to choose from on the dev site (2 Dec). Arpit picked the light Saffron over a dark and a teal
 * one and asked for 7 more like it: light page, white cards, one colour that carries the app.
 *   ?look=saffron  today's orange, cleaner page            ?look=sona     gold, Bumble-bright Post
 *   ?look=gulabi   rani pink                               ?look=neel     indigo, orange savings
 *   ?look=jamun    deep purple                             ?look=mono     black and white, orange money
 *   ?look=aasmaan  saffron on a pale sky page              ?look=chai     rust on warm stone
 *   ?look=saffron-chai  Saffron's orange on Chai's page
 * Read once at start-up (web, dev site only) and kept for the tab; the live app keeps the colours above.
 */
type Colours = Partial<Record<keyof typeof M, string>>;
type Light = {
  page: string;
  tints: [string, string, string, string]; // grouped boxes, tab bar, pressed states: lightest to darkest
  line: string;
  primary: string;
  pc: string; // primary container: Profile's savings card, chips
  onPc: string;
  accent?: string; // the savings amount on top
  post?: string;
  onPost?: string;
  ink?: [string, string]; // text, softer text
};
const light = (o: Light): Colours => ({
  surface: o.page,
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: o.tints[0],
  surfaceContainer: o.tints[1],
  surfaceContainerHigh: o.tints[2],
  surfaceContainerHighest: o.tints[3],
  secondaryContainer: o.tints[1],
  outlineVariant: o.line,
  primary: o.primary,
  primaryContainer: o.pc,
  onPrimaryContainer: o.onPc,
  ...(o.ink ? { onSurface: o.ink[0], onSurfaceVariant: o.ink[1], onSecondaryContainer: o.ink[0] } : null),
  topBar: o.page,
  onTopBar: o.ink?.[0] ?? M.onSurface,
  onTopBarVariant: o.ink?.[1] ?? M.onSurfaceVariant,
  topBarOutline: o.line,
  topBarAccent: o.accent ?? o.primary,
  post: o.post ?? o.primary,
  onPost: o.onPost ?? '#FFFFFF',
});
const COOL: [string, string] = ['#1A1B22', '#454857'];
const LOOKS: Record<string, { m: Colours; shadow: string }> = {
  saffron: {
    shadow: '35,26,22',
    m: light({ page: '#FAF6F2', tints: ['#F5EEE8', '#F0E7E0', '#EBE1D9', '#E5D9D0'], line: '#DED0C5', primary: '#C74800', pc: '#FFE2CF', onPc: '#5C1F00' }),
  },
  sona: {
    shadow: '45,32,0',
    m: light({ page: '#FFFBF1', tints: ['#FBF3DF', '#F6EBCF', '#F1E3C2', '#EBDBB3'], line: '#E3D3AE', primary: '#955700', pc: '#FFE7A8', onPc: '#3D2800', post: '#F5B900', onPost: '#2B1D00' }),
  },
  gulabi: {
    shadow: '60,10,35',
    m: light({ page: '#FDF5F7', tints: ['#FAEAEF', '#F6E0E7', '#F1D6DF', '#ECCCD7'], line: '#E8CBD5', primary: '#B0176A', pc: '#FFD8E8', onPc: '#5C0033' }),
  },
  neel: {
    shadow: '20,22,60',
    m: light({ page: '#F4F5FA', tints: ['#ECEEF7', '#E4E7F3', '#DCE0EE', '#D4D9E9'], line: '#CCD1E4', primary: '#3B40B0', pc: '#DEE0FF', onPc: '#14186B', accent: '#C74800', ink: COOL }),
  },
  jamun: {
    shadow: '40,15,60',
    m: light({ page: '#F8F4FB', tints: ['#F1EAF7', '#EBE1F3', '#E4D8EE', '#DDCFE9'], line: '#D8CCE5', primary: '#6A2E9E', pc: '#EFDBFF', onPc: '#2E0052', ink: COOL }),
  },
  mono: {
    shadow: '0,0,0',
    m: light({ page: '#F4F4F5', tints: ['#EFEFF1', '#E9E9EC', '#E3E3E7', '#DCDCE1'], line: '#D4D4D8', primary: '#18181B', pc: '#E4E4E7', onPc: '#18181B', accent: '#C74800', ink: ['#18181B', '#52525B'] }),
  },
  aasmaan: {
    shadow: '15,35,60',
    m: light({ page: '#F0F6FB', tints: ['#E7F0F8', '#DEEAF5', '#D5E3F1', '#CCDDED'], line: '#C7D7E6', primary: '#C74800', pc: '#FFDBCE', onPc: '#5C1F00', ink: COOL }),
  },
  // 9th (2 Dec, Arpit): Saffron's orange on Chai's darker page, so the cards stand out more.
  'saffron-chai': {
    shadow: '50,30,15',
    m: light({ page: '#F3EEE8', tints: ['#EDE5DC', '#E7DDD2', '#E1D5C8', '#DACCBE'], line: '#D6C8BA', primary: '#C74800', pc: '#FFE2CF', onPc: '#5C1F00' }),
  },
  chai: {
    shadow: '50,30,15',
    m: light({ page: '#F3EEE8', tints: ['#EDE5DC', '#E7DDD2', '#E1D5C8', '#DACCBE'], line: '#D6C8BA', primary: '#9C3F0C', pc: '#F6DCC8', onPc: '#4A1C02' }),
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
