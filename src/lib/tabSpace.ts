import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** The floating tab bar (3 Dec): a 168 x 44 pill, icons only, 10 above the bottom edge (plus the phone's own inset). */
export const TAB_BAR_H = 44;
/** Exactly its three 56 x 44 buttons, no space around them (3 Dec, Arpit: "zero white space"). */
export const TAB_BAR_W = 168;
export const TAB_BAR_GAP = 10;

/** Room a tab screen leaves at its bottom so nothing ends up under the floating tab bar. */
export function useTabSpace(extra = 12): number {
  const insets = useSafeAreaInsets();
  return TAB_BAR_H + TAB_BAR_GAP + insets.bottom + extra;
}

/**
 * The selected tab's highlight (3 Dec, Arpit: nothing spilling out of the pill). Each tab button has 5 px of
 * padding from the navigator, so the highlight is its third of the bar less 10 px each way: an even 5 px all
 * round inside the bar.
 */
export const TAB_HL_W = (TAB_BAR_W - 4) / 3 - 10;
export const TAB_HL_H = TAB_BAR_H - 10;
