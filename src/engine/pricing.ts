import type { CatalogItem } from '@/data/catalog';
import type { ChainId, CityPrices, Offer } from '@/types';
import { getLang } from '@/i18n';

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
