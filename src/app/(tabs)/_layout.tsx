import { Tabs } from 'expo-router';
import { useWindowDimensions, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LanguageButton } from '../../components/LanguageButton';
import { Logo } from '../../components/Logo';
import { TabIcon, type TabIconName } from '../../components/TabIcon';
import { useT } from '../../lib/i18n';
import { TAB_BAR_GAP, TAB_BAR_H, TAB_BAR_W, TAB_HL_H, TAB_HL_W } from '../../lib/tabSpace';
import { E, M, T } from '../../lib/theme';
import { trackOnce } from '../../lib/track';

const icon = (name: TabIconName) =>
  function Icon({ focused, color }: { focused: boolean; color: ColorValue }) {
    return <TabIcon name={name} focused={focused} color={color} />;
  };

/** Material navigation bar: 3 destinations, the selected one in a pill. */
export default function TabsLayout() {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // Only as wide as its three icons (3 Dec, Arpit: no empty, unclickable bar), centred.
  const barW = Math.min(TAB_BAR_W, width - 32);
  return (
    <Tabs
      screenListeners={({ route }) => ({
        focus: () => trackOnce(`tab:${route.name}`, 'tab_open', { tab: route.name === 'index' ? 'feed' : route.name }),
      })}
      // The phone's bottom inset is already in the bar's distance from the edge; none inside it.
      safeAreaInsets={{ bottom: 0 }}
      screenOptions={{
        tabBarActiveTintColor: M.onSurface,
        tabBarInactiveTintColor: M.onSurfaceVariant,
        headerStyle: { backgroundColor: M.topBar },
        headerTintColor: M.onTopBar,
        headerShadowVisible: false,
        headerTitleStyle: T.titleLarge,
        // Floating, like Instagram's (3 Dec, Arpit): a slim rounded bar hanging above the bottom edge, icons
        // only (the names stay for screen readers).
        tabBarShowLabel: false,
        tabBarStyle: {
          position: 'absolute',
          // The navigator pins the bar with start: 0 / end: 0, and on Android start beats left: the pill stuck
          // to the left edge (3 Dec, Arpit's Android photo). Give every edge the same gap.
          left: (width - barW) / 2,
          right: (width - barW) / 2,
          start: (width - barW) / 2,
          end: (width - barW) / 2,
          width: barW,
          bottom: TAB_BAR_GAP + insets.bottom,
          height: TAB_BAR_H,
          paddingTop: 0,
          paddingBottom: 0,
          paddingHorizontal: 2,
          borderRadius: TAB_BAR_H / 2,
          overflow: 'hidden', // nothing pokes out of the pill
          borderTopWidth: 0,
          backgroundColor: M.surfaceContainerHigh,
          ...E[3],
        },
        // The navigator gives each tab 5 px padding and a 31 x 28 icon box; the highlight needs its own size.
        tabBarItemStyle: { height: TAB_BAR_H, padding: 0, margin: 0, justifyContent: 'center', alignItems: 'center' },
        tabBarIconStyle: { width: TAB_HL_W, height: TAB_HL_H, marginTop: 0, marginBottom: 0 },
        tabBarLabelStyle: { ...T.labelMedium, marginTop: 2 },
        sceneStyle: { backgroundColor: M.surface },
        headerRight: () => <LanguageButton />,
      }}
    >
      {/* Feed and New request draw their own one-row top bar (TopBar). */}
      <Tabs.Screen name="index" options={{ title: t('tab.feed'), tabBarAccessibilityLabel: t('tab.feed'), tabBarButtonTestID: 'tab-feed', headerShown: false, tabBarIcon: icon('home') }} />
      <Tabs.Screen name="new" options={{ title: t('tab.new'), tabBarAccessibilityLabel: t('tab.new'), tabBarButtonTestID: 'tab-new', headerShown: false, tabBarIcon: icon('new') }} />
      <Tabs.Screen name="mine" options={{ title: t('tab.mine'), tabBarAccessibilityLabel: t('tab.mine'), tabBarButtonTestID: 'tab-mine', headerTitle: () => <Logo color={M.onTopBar} />, tabBarIcon: icon('mine') }} />
    </Tabs>
  );
}
