import { NativeTabs } from 'expo-router/native-tabs';
import { Platform } from 'react-native';

import { Colors } from '@/constants/theme';

// On the web the tabs render as a top bar whose default padding fits only four labels on a phone.
if (Platform.OS === 'web' && typeof document !== 'undefined' && !document.getElementById('avanta-tabs')) {
  const style = document.createElement('style');
  style.id = 'avanta-tabs';
  style.textContent = '@media (max-width: 480px) { [role="tablist"] [role="tab"] { padding-left: 12px; padding-right: 12px; } }';
  document.head.appendChild(style);
}

export default function TabsLayout() {
  return (
    <NativeTabs
      backgroundColor={Colors.white}
      indicatorColor={Colors.sageLight}
      iconColor={{ default: Colors.textMuted, selected: Colors.forest }}
      labelStyle={{ default: { color: Colors.textMuted }, selected: { color: Colors.forest } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="meals">
        <NativeTabs.Trigger.Label>Meals</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="fork.knife" md="restaurant" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="list">
        <NativeTabs.Trigger.Label>List</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'checklist', selected: 'checklist' }} md="checklist" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="deals">
        <NativeTabs.Trigger.Label>Prices</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'tag', selected: 'tag.fill' }} md="sell" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="budget">
        <NativeTabs.Trigger.Label>Budget</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'chart.bar', selected: 'chart.bar.fill' }} md="bar_chart" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
