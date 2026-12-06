import AsyncStorage from '@react-native-async-storage/async-storage';

import { fetchText } from '@/services/http';
import type { EbagPrice } from '@/types';

const DAY = 86_400_000;
const memo = new Map<number, Promise<EbagPrice | null>>();

/** Name and price from an eBag product page's schema.org data, or null if the page has none. */
export function parseEbagProduct(html: string, id: number, url: string): EbagPrice | null {
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      const d = JSON.parse(m[1]);
      if (d['@type'] !== 'Product') continue;
      const offer = Array.isArray(d.offers) ? d.offers[0] : d.offers;
      const price = Number(offer?.price);
      if (!(price > 0) || (offer?.priceCurrency && offer.priceCurrency !== 'EUR')) return null;
      if (offer?.availability && !/InStock/.test(offer.availability)) return null;
      return { id, name: String(d.name), price, url, at: new Date().toISOString() };
    } catch {
      // not JSON: next block
    }
  }
  return null;
}

/**
 * The current eBag price of one product, read from its public page by the phone (only for the
 * user's own Favourites, at most once a day per product).
 */
export function ebagPrice(id: number, slug: string): Promise<EbagPrice | null> {
  let p = memo.get(id);
  if (!p) {
    p = (async () => {
      const key = `ebag:${id}`;
      const saved = await AsyncStorage.getItem(key).then((r) => (r ? (JSON.parse(r) as EbagPrice) : null)).catch(() => null);
      if (saved && Date.now() - Date.parse(saved.at) < DAY) return saved;
      const url = `https://ebag.bg/${slug}/${id}`;
      try {
        const found = parseEbagProduct(await fetchText(url, { headers: { 'Accept-Language': 'bg' } }, 15_000), id, url);
        if (found) AsyncStorage.setItem(key, JSON.stringify(found)).catch(() => {});
        return found;
      } catch {
        return saved; // offline: yesterday's price beats nothing
      }
    })();
    memo.set(id, p);
    // a failed lookup is tried again next time, not remembered for the whole session
    const mine = p;
    mine.then((v) => { if (!v && memo.get(id) === mine) memo.delete(id); });
  }
  return p;
}
