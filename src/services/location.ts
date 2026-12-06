import * as Location from 'expo-location';

import { msg } from '@/i18n';

export type Located = {
  coords: { lat: number; lon: number };
  cityName: string | null;
};

/** Ask for permission and get the user's position and city name. Throws if permission is denied. */
export async function locate(): Promise<Located> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') throw new Error(msg('Location permission was not granted'));
  const pos =
    (await Location.getLastKnownPositionAsync({ maxAge: 10 * 60_000 })) ??
    (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
  const coords = { lat: pos.coords.latitude, lon: pos.coords.longitude };
  let cityName: string | null = null;
  try {
    const [place] = await Location.reverseGeocodeAsync({ latitude: coords.lat, longitude: coords.lon });
    cityName = place?.city ?? place?.subregion ?? place?.region ?? null;
  } catch {
    // geocoding is best effort; the user can pick the city by hand
  }
  return { coords, cityName };
}
