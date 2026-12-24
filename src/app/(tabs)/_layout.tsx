import { NativeTabs } from 'expo-router/native-tabs';

import { tap } from '@/ui/components';
import { C } from '@/ui/theme';

// A light tick when a bottom tab is tapped.
const onTabPress = { tabPress: () => tap() };

export default function TabsLayout() {
  return (
    <NativeTabs backgroundColor={C.bgDeep} indicatorColor={C.cardHi} iconColor={{ default: C.faint, selected: C.amber }} labelStyle={{ default: { color: C.faint }, selected: { color: C.amber } }}>
      <NativeTabs.Trigger name="index" listeners={onTabPress}>
        <NativeTabs.Trigger.Label>Create</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'sparkles', selected: 'sparkles' }} md="auto_awesome" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="library" listeners={onTabPress}>
        <NativeTabs.Trigger.Label>Library</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'books.vertical', selected: 'books.vertical.fill' }} md="library_music" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings" listeners={onTabPress}>
        <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'gearshape', selected: 'gearshape.fill' }} md="settings" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
