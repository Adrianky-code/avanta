import * as Location from 'expo-location';

import { msg } from '@/i18n';

export type Located = {
  coords: { lat: number; lon: number };
};

/**
 * Ask for permission and get the user's position. Throws if permission is denied.
 * No reverse geocoding: that would send the exact position to Apple or Google. The town is found
 * on the phone from the feed's town centres.
 */
export async function locate(): Promise<Located> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') throw new Error(msg('Location permission was not granted'));
  const pos =
    (await Location.getLastKnownPositionAsync({ maxAge: 10 * 60_000 })) ??
    (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
  return { coords: { lat: pos.coords.latitude, lon: pos.coords.longitude } };
}
