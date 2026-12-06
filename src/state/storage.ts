import AsyncStorage from '@react-native-async-storage/async-storage';

/** A saved value, or null when it's missing or unreadable (a damaged copy never crashes the app). */
export async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

/** Save a value. A full disk only means it isn't kept; the app carries on. */
export function writeJson(key: string, value: unknown) {
  AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {});
}
