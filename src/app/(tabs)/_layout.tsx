import { NativeTabs } from 'expo-router/native-tabs';

import { C } from '@/ui/theme';

export default function TabsLayout() {
  return (
    <NativeTabs backgroundColor={C.bgDeep} indicatorColor={C.cardHi} iconColor={{ default: C.faint, selected: C.amber }} labelStyle={{ default: { color: C.faint }, selected: { color: C.amber } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Create</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'sparkles', selected: 'sparkles' }} md="auto_awesome" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="library">
        <NativeTabs.Trigger.Label>Library</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'books.vertical', selected: 'books.vertical.fill' }} md="library_music" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'gearshape', selected: 'gearshape.fill' }} md="settings" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
