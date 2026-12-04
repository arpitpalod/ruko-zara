import type { ComponentType, ReactNode } from 'react';
import { Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

/**
 * Icons (Lucide, drawn as SVG) instead of emojis: emojis look different on every phone, icons
 * look the same everywhere and take the text's colour.
 */
// One file per icon: importing from the package root would pull in all 1,500+ icons (~250 KB).
export { default as Ban } from 'lucide-react-native/icons/ban';
export { default as CirclePlus } from 'lucide-react-native/icons/circle-plus';
export { default as House } from 'lucide-react-native/icons/house';
export { default as User } from 'lucide-react-native/icons/user';
export { default as BadgeCheck } from 'lucide-react-native/icons/badge-check';
export { default as ArrowLeft } from 'lucide-react-native/icons/arrow-left';
export { default as Camera } from 'lucide-react-native/icons/camera';
export { default as ChevronDown } from 'lucide-react-native/icons/chevron-down';
export { default as CircleCheck } from 'lucide-react-native/icons/circle-check';
export { default as Eye } from 'lucide-react-native/icons/eye';
export { default as EyeOff } from 'lucide-react-native/icons/eye-off';
export { default as Globe } from 'lucide-react-native/icons/globe';
export { default as Moon } from 'lucide-react-native/icons/moon';
export { default as Sun } from 'lucide-react-native/icons/sun';
export { default as Link2 } from 'lucide-react-native/icons/link-2';
export { default as PartyPopper } from 'lucide-react-native/icons/party-popper';
export { default as ShieldCheck } from 'lucide-react-native/icons/shield-check';
export { default as ShoppingBag } from 'lucide-react-native/icons/shopping-bag';
export { default as Share2 } from 'lucide-react-native/icons/share-2';
export { default as X } from 'lucide-react-native/icons/x';
export { default as Vote } from 'lucide-react-native/icons/vote';
export { default as Check } from 'lucide-react-native/icons/check';
export { default as Pointer } from 'lucide-react-native/icons/pointer';
export { default as ShoppingCart } from 'lucide-react-native/icons/shopping-cart';
export { default as CirclePause } from 'lucide-react-native/icons/circle-pause';
export { default as MessageCircle } from 'lucide-react-native/icons/message-circle';
export { default as ArrowUpRight } from 'lucide-react-native/icons/arrow-up-right';
export { default as Send } from 'lucide-react-native/icons/send';
export { default as LogOut } from 'lucide-react-native/icons/log-out';
export { default as Undo2 } from 'lucide-react-native/icons/undo-2';
export { default as Smartphone } from 'lucide-react-native/icons/smartphone';
export { default as Shirt } from 'lucide-react-native/icons/shirt';
export { default as Utensils } from 'lucide-react-native/icons/utensils';
export { default as Sparkles } from 'lucide-react-native/icons/sparkles';
export { default as Sofa } from 'lucide-react-native/icons/sofa';
export { default as Plane } from 'lucide-react-native/icons/plane';
export { default as Ticket } from 'lucide-react-native/icons/ticket';
export { default as Dumbbell } from 'lucide-react-native/icons/dumbbell';
export { default as Package } from 'lucide-react-native/icons/package';

export type LucideIcon = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

/** An icon and text on one line; the icon takes the text's colour and size. */
export function IconText({
  icon: I,
  color,
  size = 15,
  style,
  box,
  children,
}: {
  icon: LucideIcon;
  color: string;
  size?: number;
  style?: StyleProp<TextStyle>;
  box?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 6 }, box]}>
      <I size={size} color={color} strokeWidth={2.25} />
      <Text style={[{ color, flexShrink: 1 }, style]}>{children}</Text>
    </View>
  );
}
