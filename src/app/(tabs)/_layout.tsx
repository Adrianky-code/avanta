import { NativeTabs } from 'expo-router/native-tabs';
import { Platform } from 'react-native';

import { Colors } from '@/constants/theme';
import { t } from '@/i18n';

// On the web the tabs render as a top bar whose default padding fits only four labels on a phone
// (fewer in Bulgarian).
if (Platform.OS === 'web' && typeof document !== 'undefined' && !document.getElementById('avanta-tabs')) {
  const style = document.createElement('style');
  style.id = 'avanta-tabs';
  style.textContent = [
    '@media (max-width: 480px) { [role="tablist"] [role="tab"] { padding-left: 8px; padding-right: 8px; } [role="tablist"] [role="tab"] span { font-size: 12.5px; } }',
    '@media (max-width: 380px) { [role="tablist"] [role="tab"] { padding-left: 5px; padding-right: 5px; } }',
  ].join('\n');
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
        <NativeTabs.Trigger.Label>{t('Home')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="meals">
        <NativeTabs.Trigger.Label>{t('Meals')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="fork.knife" md="restaurant" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="list">
        <NativeTabs.Trigger.Label>{t('List')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'checklist', selected: 'checklist' }} md="checklist" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="deals">
        <NativeTabs.Trigger.Label>{t('Prices')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'tag', selected: 'tag.fill' }} md="sell" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="budget">
        <NativeTabs.Trigger.Label>{t('Budget')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'chart.bar', selected: 'chart.bar.fill' }} md="bar_chart" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
