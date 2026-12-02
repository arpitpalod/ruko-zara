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
        // Floating, like Instagram's (3 Dec, Arpit): a rounded bar hanging above the bottom edge.
        tabBarStyle: {
          position: 'absolute',
          left: 16,
          right: 16,
          bottom: TAB_BAR_GAP + insets.bottom,
          height: TAB_BAR_H,
          paddingTop: 5,
          paddingBottom: 9,
          borderRadius: 35,
          borderTopWidth: 0,
          backgroundColor: M.surfaceContainerHigh,
          ...E[3],
        },
        tabBarItemStyle: { borderRadius: 26 },
        tabBarLabelStyle: { ...T.labelMedium, marginTop: 2 },
        sceneStyle: { backgroundColor: M.surface },
        headerRight: () => <LanguageButton />,
      }}
    >
      {/* Feed and New request draw their own one-row top bar (TopBar). */}
      <Tabs.Screen name="index" options={{ title: t('tab.feed'), headerShown: false, tabBarIcon: icon('home') }} />
      <Tabs.Screen name="new" options={{ title: t('tab.new'), headerShown: false, tabBarIcon: icon('new') }} />
      <Tabs.Screen name="mine" options={{ title: t('tab.mine'), headerTitle: () => <Logo color={M.onTopBar} />, tabBarIcon: icon('mine') }} />
    </Tabs>
  );
}
