import { Tabs } from 'expo-router';
import { Text, type ColorValue } from 'react-native';

import { tap } from '@/ui/components';
import { C } from '@/ui/theme';

// Web preview only: native tabs aren't available in the browser.
function TabIcon({ glyph, color }: { glyph: string; color: ColorValue }) {
  return <Text style={{ color, fontSize: 18 }}>{glyph}</Text>;
}

const onTabPress = { tabPress: () => tap() };

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: C.bgDeep, borderTopColor: C.line },
        tabBarActiveTintColor: C.amber,
        tabBarInactiveTintColor: C.faint,
      }}>
      <Tabs.Screen name="index" listeners={onTabPress} options={{ title: 'Create', tabBarIcon: ({ color }) => <TabIcon glyph="✨" color={color} /> }} />
      <Tabs.Screen name="library" listeners={onTabPress} options={{ title: 'Library', tabBarIcon: ({ color }) => <TabIcon glyph="📚" color={color} /> }} />
      <Tabs.Screen name="settings" listeners={onTabPress} options={{ title: 'Settings', tabBarIcon: ({ color }) => <TabIcon glyph="⚙" color={color} /> }} />
    </Tabs>
  );
}
