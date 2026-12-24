import { Tabs } from 'expo-router';
import { Text, type ColorValue } from 'react-native';

import { C } from '@/ui/theme';

// Web preview only: native tabs aren't available in the browser.
function TabIcon({ glyph, color }: { glyph: string; color: ColorValue }) {
  return <Text style={{ color, fontSize: 18 }}>{glyph}</Text>;
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: C.bgDeep, borderTopColor: C.line },
        tabBarActiveTintColor: C.amber,
        tabBarInactiveTintColor: C.faint,
      }}>
      <Tabs.Screen name="index" options={{ title: 'Create', tabBarIcon: ({ color }) => <TabIcon glyph="✨" color={color} /> }} />
      <Tabs.Screen name="library" options={{ title: 'Library', tabBarIcon: ({ color }) => <TabIcon glyph="📚" color={color} /> }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: ({ color }) => <TabIcon glyph="⚙" color={color} /> }} />
    </Tabs>
  );
}
