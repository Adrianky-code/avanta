import type { ChainId, CityPrices, FuelPrices, Store, Travel } from '@/types';

import { roundTripCost } from '@/data/travel';

import type { ListLine } from './list';
import { formatEuro, priceAt, round2, type PricedItem } from './pricing';
import { t } from '@/i18n';

export type PlanLine = { line: ListLine; priced: PricedItem | null };

export type Plan = {
  chains: ChainId[];
  lines: PlanLine[];
  /** Sum of product costs. */
  productTotal: number;
  /** Cost of extra trips beyond the first store, in €. */
  tripCost: number;
  /** productTotal + tripCost: what the plan is ranked on. */
  practicalTotal: number;
  missing: number;
};

export type Recommendation = {
  best: Plan;
  singleStore: Plan[];
  bestSplit?: Plan;
  /** Saving of the best plan vs. the average single store, in €. */
  savingVsAverage: number;
  reason: string;
};

/** Town and pump prices for the cost of a trip; both optional (typical fare, last known fuel). */
export type TripContext = { cityName?: string; fuel?: FuelPrices };

/**
 * Extra cost of adding a store: the user's own value of a trip, plus getting there and back:
 * two city-transport tickets, or the fuel for a car round trip to the chain's nearest shop.
 */
export function extraTripCost(chain: ChainId, stores: Store[], travel: Travel, base: number, trip: TripContext = {}) {
  if (travel === 'transit') return base + roundTripCost('transit', 0, trip);
  const nearest = stores.filter((s) => s.chain === chain).sort((a, b) => a.distanceKm - b.distanceKm)[0];
  return base + (nearest ? roundTripCost(travel, nearest.distanceKm, trip) : 0);
}

/** Each line priced at each chain once, so the store combinations below only add numbers up. */
type PriceTable = Map<ChainId, PricedItem | null>[];

function buildPlan(lines: ListLine[], table: PriceTable, chains: ChainId[], tripCost: number): Plan {
  const planLines = lines.map((line, i) => {
    let best: PricedItem | null = null;
    for (const c of chains) {
      const p = table[i].get(c) ?? null;
      if (p && (!best || p.cost < best.cost)) best = p;
    }
    return { line, priced: best };
  });
  const productTotal = round2(planLines.reduce((s, l) => s + (l.priced?.cost ?? 0), 0));
  const missing = planLines.filter((l) => !l.priced).length;
  return { chains, lines: planLines, productTotal, tripCost: round2(tripCost), practicalTotal: round2(productTotal + tripCost), missing };
}

/**
 * Compare buying everything at one chain against splitting across two.
 * A split only wins when its savings beat the extra trip. Missing items count as a heavy penalty,
 * so a store that lacks half the list doesn't win on price.
 */
export type ShopOptions = { dislikes: string[]; stores: Store[]; travel: Travel; extraStoreCost: number; trip?: TripContext };

export function recommend(
  lines: ListLine[],
  city: CityPrices,
  chains: ChainId[],
  opts: ShopOptions,
): Recommendation | null {
  const priced = chains.filter((c) => city.prices[c]);
  // `stores` holds the shops within the user's search radius: once they're known, a chain with none
  // nearby isn't suggested (no "Kaufland" 6 km away when the radius is 2 km). Unknown: all chains.
  const nearby = priced.filter((c) => opts.stores.some((s) => s.chain === c));
  const usable = opts.stores.length && nearby.length ? nearby : priced;
  if (!usable.length || !lines.length) return null;
  const MISSING_PENALTY = 15;
  const rank = (p: Plan) => p.practicalTotal + p.missing * MISSING_PENALTY;

  const table: PriceTable = lines.map((l) => new Map(usable.map((c) => [c, priceAt(city, c, l.item, l.needed, opts.dislikes)])));
  const singleStore = usable
    .map((c) => buildPlan(lines, table, [c], 0))
    .sort((a, b) => rank(a) - rank(b));

  let bestSplit: Plan | undefined;
  for (let i = 0; i < usable.length; i++) {
    for (let j = i + 1; j < usable.length; j++) {
      const [a, b] = [usable[i], usable[j]];
      // the trip cost applies to whichever store is further away
      const trip = Math.max(
        extraTripCost(a, opts.stores, opts.travel, opts.extraStoreCost, opts.trip),
        extraTripCost(b, opts.stores, opts.travel, opts.extraStoreCost, opts.trip),
      );
      const plan = buildPlan(lines, table, [a, b], trip);
      // a "split" where one store gets nothing isn't a split
      const used = new Set(plan.lines.map((l) => l.priced?.chain));
      if (used.size < 2) continue;
      if (!bestSplit || rank(plan) < rank(bestSplit)) bestSplit = plan;
    }
  }

  const bestSingle = singleStore[0];
  const useSplit = !!bestSplit && rank(bestSplit) < rank(bestSingle);
  const best = useSplit ? bestSplit! : bestSingle;

  const complete = singleStore.filter((p) => p.missing === bestSingle.missing);
  const average = complete.reduce((s, p) => s + p.productTotal, 0) / complete.length;
  const savingVsAverage = round2(Math.max(0, average - best.productTotal));

  let reason: string;
  if (useSplit && bestSplit) {
    const saved = round2(bestSingle.productTotal - bestSplit.productTotal);
    reason = t('Splitting saves {saved} on products, more than the {trip} an extra trip costs you.', { saved: formatEuro(saved), trip: formatEuro(bestSplit.tripCost) });
  } else if (bestSplit) {
    const saved = round2(bestSingle.productTotal - bestSplit.productTotal);
    reason = saved > 0
      ? t('A second store would save only {saved}, less than the {trip} extra trip. One store is the better deal.', { saved: formatEuro(saved), trip: formatEuro(bestSplit.tripCost) })
      : t('One store already has the best prices for your list.');
  } else {
    reason = t('Only one of your stores sells this list.');
  }

  return { best, singleStore, bestSplit, savingVsAverage, reason };
}
