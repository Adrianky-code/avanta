import * as Location from 'expo-location';

import type { FeedIndex } from '@/types';
import { msg } from '@/i18n';

const CYR: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm',
  н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh',
  щ: 'sht', ъ: 'a', ь: 'y', ю: 'yu', я: 'ya',
};

/** Compare city names regardless of script: "София", "Sofia", "Sofiya" all become "sofia". */
export function cityKey(name: string) {
  const latin = name
    .toLowerCase()
    .replace(/^(гр\.|град|с\.|city of)\s*/, '')
    .split('')
    .map((c) => CYR[c] ?? c)
    .join('');
  return latin
    .replace(/kh/g, 'h')
    .replace(/iya/g, 'ia')
    .replace(/ya/g, 'ia')
    .replace(/y/g, 'i')
    .replace(/[^a-z]/g, '');
}

export function matchCity(name: string | null | undefined, index: FeedIndex) {
  if (!name) return null;
  const key = cityKey(name);
  const hit = index.cities.find((c) => c.name && cityKey(c.name) === key);
  return hit && hit.name ? { ekatte: hit.ekatte, name: hit.name } : null;
}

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
