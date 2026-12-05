import { CHAINS, CHAIN_IDS } from '@/data/catalog';
import { EXTRA_STORES, type ExtraStore } from '@/data/extra-stores';
import { REPO_URL } from '@/constants/links';
import { loadStoreList } from '@/services/feed';
import { fetchJson } from '@/services/http';
import type { ChainId, Store, StoreRow } from '@/types';
import { getLang, msg } from '@/i18n';

/** Public OpenStreetMap Overpass servers, tried in order. */
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];

export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

export function chainOf(tags: Record<string, string | undefined>): ChainId | null {
  const text = [tags.brand, tags['brand:en'], tags.name, tags['name:en'], tags.operator].filter(Boolean).join(' ');
  return CHAIN_IDS.find((id) => CHAINS[id].match.test(text)) ?? null;
}

type OverpassElement = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

/** Shops of the supported chains from the store list within `radiusKm`, nearest first. Runs on the phone. */
export function storesNear(rows: StoreRow[], at: { lat: number; lon: number }, radiusKm: number): Store[] {
  const out: Store[] = [];
  for (const [id, lat, lon, text, address, name] of rows) {
    const chain = chainOf({ name: text });
    if (!chain) continue;
    const d = distanceKm(at, { lat, lon });
    if (d <= radiusKm) out.push({ id, chain, name: name || CHAINS[chain].name, lat, lon, distanceKm: d, address: address || undefined });
  }
  return out.sort((a, b) => a.distanceKm - b.distanceKm);
}

/**
 * Adds the hand-added shops within `radiusKm`. A shop of the same chain already within 300 m is
 * taken to be the same one (OSM caught up) and keeps its map data.
 */
export function withExtras(found: Store[], at: { lat: number; lon: number }, radiusKm: number, extras: ExtraStore[] = EXTRA_STORES): Store[] {
  const add: Store[] = [];
  for (const x of extras) {
    const d = distanceKm(at, x);
    if (d > radiusKm || found.some((s) => s.chain === x.chain && distanceKm(s, x) < 0.3)) continue;
    add.push({ id: x.id, chain: x.chain, name: x.name, lat: x.lat, lon: x.lon, distanceKm: d, address: x.address, query: `${CHAINS[x.chain].name}, ${x.address}, ${x.town}` });
  }
  return add.length ? [...found, ...add].sort((a, b) => a.distanceKm - b.distanceKm) : found;
}

/**
 * Supermarkets of the supported chains within `radiusKm`, nearest first.
 * From the daily store list when available (nothing about the user is sent); otherwise from the
 * public Overpass servers, which are often overloaded.
 */
export async function findStores(at: { lat: number; lon: number }, radiusKm: number): Promise<Store[]> {
  const list = await loadStoreList();
  if (list?.stores.length) return withExtras(storesNear(list.stores, at, radiusKm), at, radiusKm);
  try {
    return withExtras(await overpassStores(at, radiusKm), at, radiusKm);
  } catch (e) {
    const extras = withExtras([], at, radiusKm);
    if (extras.length) return extras;
    throw e;
  }
}

async function overpassStores(at: { lat: number; lon: number }, radiusKm: number): Promise<Store[]> {
  // Only a rounded position (about 100 m) leaves the phone; the search circle grows to make up for it.
  // Distances below use the exact position, on the device.
  const r = Math.round(radiusKm * 1000) + 150;
  const qLat = at.lat.toFixed(3), qLon = at.lon.toFixed(3);
  const query = `[out:json][timeout:25];nwr["shop"~"^(supermarket|convenience)$"](around:${r},${qLat},${qLon});out center tags;`;
  let lastError: unknown;
  for (const url of OVERPASS) {
    try {
      const json = await fetchJson<{ elements: OverpassElement[] }>(url, {
        method: 'POST',
        // Overpass refuses generic clients (HTTP 406); say who we are, as its usage policy asks
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': `Avanta/1.0 (+${REPO_URL})` },
        body: `data=${encodeURIComponent(query)}`,
      }, 30_000); // the query allows the server 25 s
      const stores: Store[] = [];
      for (const el of json.elements) {
        const tags = el.tags ?? {};
        const chain = chainOf(tags);
        const lat = el.lat ?? el.center?.lat;
        const lon = el.lon ?? el.center?.lon;
        if (!chain || lat == null || lon == null) continue;
        const street = [tags['addr:street'], tags['addr:housenumber']].filter(Boolean).join(' ');
        stores.push({
          id: `${el.type}/${el.id}`,
          chain,
          name: tags.name ?? CHAINS[chain].name,
          lat,
          lon,
          distanceKm: distanceKm(at, { lat, lon }),
          address: street || undefined,
        });
      }
      return stores.filter((s) => s.distanceKm <= radiusKm).sort((a, b) => a.distanceKm - b.distanceKm);
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError instanceof Error ? lastError : new Error(msg('Could not reach the store map'));
}

export function formatKm(km: number) {
  const bg = getLang() === 'bg';
  return km < 1 ? `${Math.round(km * 1000)} ${bg ? 'м' : 'm'}` : `${bg ? km.toFixed(1).replace('.', ',') : km.toFixed(1)} ${bg ? 'км' : 'km'}`;
}
