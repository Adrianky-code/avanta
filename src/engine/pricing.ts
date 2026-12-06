import type { CatalogItem } from '@/data/catalog';
import type { ChainId, CityPrices, Offer, ProductRow } from '@/types';
import { formatDate, getLang, t } from '@/i18n';

export type PricedItem = {
  chain: ChainId;
  offer: Offer;
  /** Packs to buy (1 for items sold by weight). */
  packs: number;
  /** Amount actually bought, in the item's unit. */
  amount: number;
  cost: number;
  unitPrice: number;
  promo: boolean;
};

export const effectivePrice = (o: Offer) => o.pp ?? o.p;

const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Today as YYYY-MM-DD, local time. */
export const localDay = (d = new Date()) => isoDay(d);

const ended = (pe: string | null | undefined, on: string) => !!pe && pe < on;

/**
 * Promo prices whose last day has passed (an old saved copy, or a report a few days old):
 * the shelf price applies again, so no plan counts on a discount that's over.
 * Returns the same object when nothing ended.
 */
export function withoutEndedPromos(city: CityPrices, on = localDay()): CityPrices {
  let changed = false;
  const prices: CityPrices['prices'] = {};
  for (const [chain, byCat] of Object.entries(city.prices) as [ChainId, Record<string, Offer[]>][]) {
    const out: Record<string, Offer[]> = {};
    for (const [cat, offers] of Object.entries(byCat)) {
      out[cat] = offers.some((o) => o.pp != null && ended(o.pe, on))
        ? offers.map((o) => {
            if (o.pp == null || !ended(o.pe, on)) return o;
            changed = true;
            const { pp: _pp, pe: _pe, pb: _pb, ...shelf } = o;
            return shelf;
          })
        : offers;
    }
    prices[chain] = out;
  }
  return changed ? { ...city, prices } : city;
}

/** The same for a town's full product list. */
export function rowsWithoutEndedPromos(rows: ProductRow[], on = localDay()): ProductRow[] {
  if (!rows.some((r) => r[4] != null && ended(r[5], on))) return rows;
  return rows.map((r) => (r[4] != null && ended(r[5], on) ? [r[0], r[1], r[2], r[3], null, null] : r));
}

/** When a promo price ends, for a badge ("Ends tomorrow", "Until Sun, 7 Dec"). Null when unknown. */
export function promoEndLabel(o: Offer, now = new Date()) {
  if (o.pp == null || !o.pe) return null;
  const [y, m, d] = o.pe.split('-').map(Number);
  const end = new Date(y, m - 1, d);
  const days = Math.round((end.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86_400_000);
  if (days < 0) return t('Promo may have ended');
  if (days === 0) return t('Ends today');
  if (days === 1) return t('Ends tomorrow');
  const date = formatDate(end, { weekday: 'short', day: 'numeric', month: 'short' });
  return o.pb ? t('Brochure until {date}', { date }) : t('Until {date}', { date });
}

/** True when a promo ends today or tomorrow, so the badge can stand out. */
export const promoEndsSoon = (o: Offer, now = new Date()) => {
  if (o.pp == null || !o.pe) return false;
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return o.pe >= isoDay(now) && o.pe <= isoDay(tomorrow);
};

const normalize = (s: string) => s.toLowerCase().normalize('NFKD');

/** Offers excluded by the user's free-text dislikes ("маслини", "olives"). */
export function offerAllowed(o: Offer, dislikes: string[]) {
  const name = normalize(o.n);
  return !dislikes.some((d) => d.trim() && name.includes(normalize(d.trim())));
}

/**
 * Cheapest way to buy `needed` units of an item at one chain, using that chain's offers
 * across the item's KZP categories. Returns null when the chain has no matching offer.
 */
export function priceAt(
  city: CityPrices,
  chain: ChainId,
  item: CatalogItem,
  needed: number,
  dislikes: string[] = [],
): PricedItem | null {
  const byCat = city.prices[chain];
  if (!byCat) return null;
  let best: PricedItem | null = null;
  for (const cat of item.cats) {
    for (const offer of byCat[String(cat)] ?? []) {
      if (!offerAllowed(offer, dislikes)) continue;
      if (!offer.q || offer.u !== item.unit) continue;
      const price = effectivePrice(offer);
      let packs: number, amount: number, cost: number;
      if (offer.w) {
        // sold by weight: buy exactly what is needed
        packs = 1;
        amount = Math.max(needed, 0.1);
        cost = price * amount;
      } else {
        packs = Math.max(1, Math.ceil(needed / offer.q - 0.15)); // allow buying ~15% less than planned
        amount = packs * offer.q;
        cost = packs * price;
      }
      const candidate: PricedItem = {
        chain,
        offer,
        packs,
        amount,
        cost: round2(cost),
        unitPrice: price / offer.q,
        promo: offer.pp != null,
      };
      if (!best || candidate.cost < best.cost) best = candidate;
    }
  }
  return best;
}

export const round2 = (n: number) => Math.round(n * 100) / 100;

/** €24.95 in English, 24,95 € in Bulgarian. */
export function formatEuro(n: number, digits = 2) {
  return getLang() === 'bg' ? `${n.toFixed(digits).replace('.', ',')}\u00A0€` : `€${n.toFixed(digits)}`;
}

const num = (n: number) => (getLang() === 'bg' ? String(n).replace('.', ',') : String(n));

export function formatAmount(amount: number, unit: string) {
  const bg = getLang() === 'bg';
  if (unit === 'pc') return `${Math.round(amount)} ${bg ? 'бр.' : 'pcs'}`;
  if (unit === 'kg') return amount < 1 ? `${Math.round(amount * 1000)} ${bg ? 'г' : 'g'}` : `${num(+amount.toFixed(2))} ${bg ? 'кг' : 'kg'}`;
  return amount < 1 ? `${Math.round(amount * 1000)} ${bg ? 'мл' : 'ml'}` : `${num(+amount.toFixed(2))} ${bg ? 'л' : 'l'}`;
}

/** The cheapest offer per chain for a catalog food, by unit price; cheapest chain first. */
export type ChainBest = { chain: ChainId; offer: Offer; unitPrice: number };

export function bestPerChain(city: CityPrices, chains: ChainId[], item: CatalogItem): ChainBest[] {
  const out: ChainBest[] = [];
  for (const chain of chains) {
    let best: ChainBest | null = null;
    for (const cat of item.cats) {
      for (const offer of city.prices[chain]?.[String(cat)] ?? []) {
        if (!offer.q || offer.u !== item.unit) continue;
        const unitPrice = effectivePrice(offer) / offer.q;
        if (!best || unitPrice < best.unitPrice) best = { chain, offer, unitPrice };
      }
    }
    if (best) out.push(best);
  }
  return out.sort((a, b) => a.unitPrice - b.unitPrice);
}
