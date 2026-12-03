import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LanguageButton } from '../../components/LanguageButton';
import { Logo } from '../../components/Logo';
import { TabIcon, type TabIconName } from '../../components/TabIcon';
import { useT } from '../../lib/i18n';
import { TAB_BAR_GAP, TAB_BAR_H } from '../../lib/tabSpace';
import { E, M, T } from '../../lib/theme';

const icon = (name: TabIconName) =>
  function Icon({ focused, color }: { focused: boolean; color: ColorValue }) {
    return <TabIcon name={name} focused={focused} color={color} />;
  };

/** Material navigation bar: 3 destinations, the selected one in a pill. */
export default function TabsLayout() {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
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
          left: 16,
          right: 16,
          bottom: TAB_BAR_GAP + insets.bottom,
          height: TAB_BAR_H,
          paddingTop: 0,
          paddingBottom: 0,
          borderRadius: 26,
          borderTopWidth: 0,
          backgroundColor: M.surfaceContainerHigh,
          ...E[3],
        },
        tabBarItemStyle: { height: TAB_BAR_H, justifyContent: 'center', paddingTop: 0, paddingBottom: 0 },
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
