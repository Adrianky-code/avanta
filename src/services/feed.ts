import AsyncStorage from '@react-native-async-storage/async-storage';

import bundled from '@/data/bundled-feed.json';
import { DEFAULT_FEED_URL } from '@/constants/links';
import { fetchJson } from '@/services/http';
import { CHAINS } from '@/data/catalog';
import type { ChainId, CityPrices, EbagIndex, FeedIndex, OfferList, ProductList, StoreList } from '@/types';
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

const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const isDay = (x: unknown) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);
export const isIndex = (d: unknown): d is FeedIndex => isRecord(d) && isDay(d.date) && Array.isArray(d.cities);
export const isCity = (d: unknown, ekatte: string): d is CityPrices =>
  isRecord(d) && isDay(d.date) && d.ekatte === ekatte && isRecord(d.prices);

const getJson = <T>(url: string) => fetchJson<T>(url, { headers: { 'Cache-Control': 'no-cache' } });

/**
 * Downloads `load`, keeping a copy for offline use. A storage error (full disk, oversized row)
 * never throws away fresh data and never fails the call: it just means no offline copy.
 * `fits` checks the shape of what arrived, and that a cached copy is for the same thing (e.g. the
 * same town): a damaged or unexpected download is treated like a failed one, and the saved copy is used.
 */
async function cached<T>(key: string, load: () => Promise<T>, fits: (d: T) => boolean = () => true): Promise<{ data: T; source: FeedSource } | null> {
  let data: T;
  try {
    data = await load();
    if (!fits(data)) throw new Error(`Unexpected data for ${key}`);
  } catch {
    try {
      const raw = await AsyncStorage.getItem(key);
      const old = raw ? (JSON.parse(raw) as T) : null;
      return old != null && fits(old) ? { data: old, source: 'cache' } : null;
    } catch {
      return null;
    }
  }
  AsyncStorage.setItem(key, JSON.stringify(data)).catch(() => {});
  return { data, source: 'live' };
}

/** Session memo for a download: failures and empty results aren't kept, so the next call retries. */
function remember<T>(memo: Map<string, Promise<T | null>>, key: string, load: () => Promise<T | null>): Promise<T | null> {
  let p = memo.get(key);
  if (!p) {
    p = load().catch(() => null);
    memo.set(key, p);
    p.then((v) => { if (v == null && memo.get(key) === p) memo.delete(key); });
  }
  return p;
}

export async function loadIndex(): Promise<{ data: FeedIndex; source: FeedSource }> {
  if (FEED_URL) {
    const r = await cached('feed:index', () => getJson<FeedIndex>(`${FEED_URL}/index.json`), isIndex);
    // if the daily feed stopped, prices built into a newer app version win
    if (r && r.data.date >= BUNDLED.date) return r;
  }
  return { data: BUNDLED, source: 'bundled' };
}

export async function loadCity(ekatte: string): Promise<{ data: CityPrices; source: FeedSource } | null> {
  if (FEED_URL) {
    const r = await cached(`feed:city:${ekatte}`, () => getJson<CityPrices>(`${FEED_URL}/cities/${ekatte}.json`), (d) => isCity(d, ekatte));
    if (r && (r.data.date >= BUNDLED.date || !BUNDLED.bundled[ekatte])) return r;
  }
  const b = BUNDLED.bundled[ekatte];
  return b ? { data: JSON.parse(b) as CityPrices, source: 'bundled' } : null;
}

/** Fetched once per app session per town; the cached copy is used offline. */
const downloads = new Map<string, Promise<unknown>>();

/**
 * A town's full food product list (for Favourites). Only with the online feed: it isn't bundled.
 * One offline copy, for the last town opened: big towns' lists are a few hundred KB each.
 */
export function loadProducts(ekatte: string): Promise<ProductList | null> {
  if (!FEED_URL) return Promise.resolve(null);
  return remember(downloads as Map<string, Promise<ProductList | null>>, `products:${ekatte}`, () =>
    cached('feed:products', () => getJson<ProductList>(`${FEED_URL}/products/${ekatte}.json`), (d) => isRecord(d) && d.ekatte === ekatte && Array.isArray(d.rows)).then((r) => r?.data ?? null),
  );
}

/** Every supported-chain supermarket in Bulgaria (from OpenStreetMap, rebuilt daily). Once per session. */
export function loadStoreList(): Promise<StoreList | null> {
  if (!FEED_URL) return Promise.resolve(null);
  return remember(downloads as Map<string, Promise<StoreList | null>>, 'stores', () =>
    cached('feed:stores', () => getJson<StoreList>(`${FEED_URL}/stores.json`), (d) => isRecord(d) && Array.isArray(d.stores)).then((r) => r?.data ?? null),
  );
}

/** The chains' published offers (Kaufland, Lidl), nationwide. Once per session. */
export function loadOffers(): Promise<OfferList | null> {
  if (!FEED_URL) return Promise.resolve(null);
  return remember(downloads as Map<string, Promise<OfferList | null>>, 'offers', () =>
    cached('feed:offers', () => getJson<OfferList>(`${FEED_URL}/offers.json`), (d) => isRecord(d) && Array.isArray(d.rows)).then((r) => r?.data ?? null),
  );
}

/** eBag's product index (ids and URL names, about 400 KB). Only when a favourite needs it; once per session. */
export function loadEbagIndex(): Promise<EbagIndex | null> {
  if (!FEED_URL) return Promise.resolve(null);
  return remember(downloads as Map<string, Promise<EbagIndex | null>>, 'ebag', () =>
    cached('feed:ebag', () => getJson<EbagIndex>(`${FEED_URL}/ebag.json`), (d) => isRecord(d) && Array.isArray(d.rows)).then((r) => r?.data ?? null),
  );
}

/** "Refresh": download the store and product lists again. */
export function forgetDownloads() {
  downloads.clear();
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

const shortDate = (date: string) => formatDate(new Date(`${date}T12:00:00`), { day: 'numeric', month: 'short' });

/** The date of the town's prices, and a note for any of `chains` whose prices are from an earlier report. */
export function freshnessLabel(city: Pick<CityPrices, 'date' | 'chainDates'>, chains: readonly ChainId[] = []) {
  const { date } = city;
  const age = ageInDays(date);
  const when = shortDate(date);
  const base =
    age <= 1 ? { text: t('Official prices reported {date}', { date: when }), stale: false }
    : age <= 3 ? { text: t('Official prices from {date} ({n} days old)', { date: when, n: age }), stale: false }
    : { text: t('Prices from {date}: {n} days old, may be outdated', { date: when, n: age }), stale: true };
  const older = chains.flatMap((c) => {
    const d = city.chainDates?.[c];
    return typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && d < date ? [{ chain: c, date: d }] : [];
  });
  if (!older.length) return base;
  const oldest = older.reduce((a, b) => (b.date < a.date ? b : a)).date;
  const note = t('{chains} didn’t report a newer day: its prices are from {date}.', {
    chains: older.map((o) => CHAINS[o.chain].name).join(', '),
    date: shortDate(oldest),
  });
  return { text: `${base.text}. ${note}`, stale: base.stale || ageInDays(oldest) > 3 };
}
