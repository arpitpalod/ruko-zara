import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** The floating tab bar (3 Dec): 52 tall, icons only, 10 above the bottom edge (plus the phone's own inset). */
export const TAB_BAR_H = 52;
export const TAB_BAR_GAP = 10;

/** Room a tab screen leaves at its bottom so nothing ends up under the floating tab bar. */
export function useTabSpace(extra = 12): number {
  const insets = useSafeAreaInsets();
  return TAB_BAR_H + TAB_BAR_GAP + insets.bottom + extra;
}
