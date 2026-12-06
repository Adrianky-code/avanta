import { Alert, Linking, Platform } from 'react-native';

import { t } from '@/i18n';

/** Opens a web page or the maps app; says so when the phone can't, instead of failing silently. */
export function openLink(url: string) {
  Linking.openURL(url).catch(() => {
    if (Platform.OS === 'web') return;
    Alert.alert(t('Could not open the link'), url);
  });
}
