import AsyncStorage from '@react-native-async-storage/async-storage';

import bundled from '@/data/bundled-feed.json';
import { DEFAULT_FEED_URL } from '@/constants/links';
import type { CityPrices, FeedIndex, ProductList, StoreList } from '@/types';
import { formatDate, t } from '@/i18n';

/**
 * Where the daily price feed lives (built by scripts/build-price-feed.mjs, published by the
 * GitHub Action in .github/workflows/price-feed.yml). Set EXPO_PUBLIC_PRICE_FEED_URL to use
 * another copy, or to "" to use only the prices built into the app.
 */
const FEED_URL = (process.env.EXPO_PUBLIC_PRICE_FEED_URL ?? DEFAULT_FEED_URL).replace(/\/$/, '');

/** Each bundled city is a JSON string, parsed when that city is opened. */
type Bundled = FeedIndex & { bundled: Record<string, string> };
const BUNDLED = bundled as unknown as Bundled;

export type FeedSource = 'live' | 'cache' | 'bundled';

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: { 'Cache-Control': 'no-cache' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json() as Promise<T>;
}

async function cached<T>(key: string, load: () => Promise<T>): Promise<{ data: T; source: FeedSource } | null> {
  try {
    const data = await load();
    await AsyncStorage.setItem(key, JSON.stringify(data));
    return { data, source: 'live' };
  } catch {
    const raw = await AsyncStorage.getItem(key);
    return raw ? { data: JSON.parse(raw) as T, source: 'cache' } : null;
  }
}

export async function loadIndex(): Promise<{ data: FeedIndex; source: FeedSource }> {
  if (FEED_URL) {
    const r = await cached('feed:index', () => getJson<FeedIndex>(`${FEED_URL}/index.json`));
    if (r) return r;
  }
  return { data: BUNDLED, source: 'bundled' };
}

export async function loadCity(ekatte: string): Promise<{ data: CityPrices; source: FeedSource } | null> {
  if (FEED_URL) {
    const r = await cached(`feed:city:${ekatte}`, () => getJson<CityPrices>(`${FEED_URL}/cities/${ekatte}.json`));
    if (r) return r;
  }
  const b = BUNDLED.bundled[ekatte];
  return b ? { data: JSON.parse(b) as CityPrices, source: 'bundled' } : null;
}

/** Fetched once per app session per town; the cached copy is used offline. */
const productLists = new Map<string, Promise<ProductList | null>>();

/** A town's full food product list (for Favourites). Only with the online feed: it isn't bundled. */
export function loadProducts(ekatte: string): Promise<ProductList | null> {
  if (!FEED_URL) return Promise.resolve(null);
  let p = productLists.get(ekatte);
  if (!p) {
    p = cached(`feed:products:${ekatte}`, () => getJson<ProductList>(`${FEED_URL}/products/${ekatte}.json`)).then((r) => r?.data ?? null);
    productLists.set(ekatte, p);
  }
  return p;
}

let storeList: Promise<StoreList | null> | null = null;

/** Every supported-chain supermarket in Bulgaria (from OpenStreetMap, rebuilt daily). Once per session. */
export function loadStoreList(): Promise<StoreList | null> {
  if (!FEED_URL) return Promise.resolve(null);
  storeList ??= cached('feed:stores', () => getJson<StoreList>(`${FEED_URL}/stores.json`)).then((r) => r?.data ?? null);
  return storeList;
}

/** "Refresh": download the store and product lists again. */
export function forgetDownloads() {
  storeList = null;
  productLists.clear();
}

export const bundledCityIds = () => Object.keys(BUNDLED.bundled);

/** Cities that have prices: every city in the feed with a live feed, else the bundled ones. */
export function cityHasPrices(ekatte: string) {
  return !!FEED_URL || ekatte in BUNDLED.bundled;
}

/** Days between the price report date and today. */
export function ageInDays(date: string) {
  const d = new Date(`${date}T12:00:00`);
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / 86_400_000));
}

export function freshnessLabel(date: string) {
  const age = ageInDays(date);
  const when = formatDate(new Date(`${date}T12:00:00`), { day: 'numeric', month: 'short' });
  if (age <= 1) return { text: t('Official prices reported {date}', { date: when }), stale: false };
  if (age <= 3) return { text: t('Official prices from {date} ({n} days old)', { date: when, n: age }), stale: false };
  return { text: t('Prices from {date}: {n} days old, may be outdated', { date: when, n: age }), stale: true };
}
