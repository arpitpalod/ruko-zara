import type { ColorValue } from 'react-native';
import { View } from 'react-native';
import { M, R } from '../lib/theme';
import { CirclePlus, House, User } from './Icon';
import { TAB_BAR_H, TAB_BAR_W } from '../lib/tabSpace';

const TAB_ITEM_W = TAB_BAR_W / 3; // the selected pill fills its third of the bar edge to edge

/** The three tab icons. The selected one sits in Material's pill-shaped indicator. */
export type TabIconName = 'home' | 'new' | 'mine';

const ICONS = { home: House, new: CirclePlus, mine: User };

export function TabIcon({ name, focused, color }: { name: TabIconName; focused: boolean; color: ColorValue }) {
  const I = ICONS[name];
  return (
    <View
      style={{
        width: TAB_ITEM_W,
        height: TAB_BAR_H,
        borderRadius: R.full,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: focused ? M.surfaceContainerHighest : 'transparent',
      }}
    >
      <I size={22} color={focused ? M.onSecondaryContainer : (color as string)} strokeWidth={focused ? 2.4 : 1.9} />
    </View>
  );
}
