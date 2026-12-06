import { ALLERGENS, CATALOG, FOOD_TAGS, type CatalogItem } from '@/data/catalog';
import { t } from '@/i18n';
import type { ChainId, CityPrices, Priority, Profile } from '@/types';

import { priceAt } from './pricing';

/** One shopping-list line: what to buy and how much (in the item's unit), for the whole household. */
export type ListLine = { item: CatalogItem; needed: number; score: number };

export type ExclusionReason = { item: CatalogItem; reason: string };

/** Weekly budget in €, whatever period the user entered. */
export function weeklyBudget(p: Pick<Profile, 'budget'>) {
  return p.budget.period === 'day' ? p.budget.amount * 7 : p.budget.amount;
}

/** Why an item can't be suggested, or null if it's fine. Allergies are strict. */
export function exclusionReason(item: CatalogItem, p: Profile): string | null {
  const allergen = item.allergens.find((a) => p.allergies.includes(a));
  if (allergen) return t('allergy: {what}', { what: ALLERGENS.find((a) => a.id === allergen)!.label.toLowerCase() });
  if (p.diet === 'vegan' && item.animal) return t('vegan');
  if (p.diet === 'vegetarian' && (item.animal === 'meat' || item.animal === 'fish')) return t('vegetarian');
  if (p.diet === 'pescatarian' && item.animal === 'meat') return t('pescatarian');
  const tag = item.tags.find((x) => p.avoid.includes(x));
  if (tag) return t('you avoid {what}', { what: FOOD_TAGS.find((x) => x.id === tag)!.label.toLowerCase() });
  const dislike = p.dislikes.find((d) => {
    const s = d.trim().toLowerCase();
    return s && (item.en.toLowerCase().includes(s) || item.bg.toLowerCase().includes(s));
  });
  if (dislike) return t('you don’t eat {what}', { what: dislike });
  if (item.needs && !item.needs.some((a) => p.appliances.includes(a))) return t('needs a cooking appliance you don’t have');
  return null;
}

export const RANK_WEIGHTS = [3, 2, 1, 0.5];

export function itemScore(item: CatalogItem, priorities: Priority[]) {
  const ranked = priorities.length ? priorities : (['balanced'] as Priority[]);
  return ranked.reduce((s, pr, i) => s + RANK_WEIGHTS[i] * item.fit[pr], 0) + (item.staple ? 1.5 : 0);
}

/**
 * Foods the user can have: not excluded by allergies, diet, dislikes or kitchen,
 * and sold by at least one of their chains in their city.
 * Returns each allowed item with its cheapest price per unit.
 */
export function allowedItems(p: Profile, city: CityPrices, chains: ChainId[]) {
  const excluded: ExclusionReason[] = [];
  const allowed = new Map<string, { item: CatalogItem; unitCost: number }>();
  const people = Math.max(1, p.household);
  for (const item of CATALOG) {
    const reason = exclusionReason(item, p);
    if (reason) { excluded.push({ item, reason }); continue; }
    let unitCost = Infinity;
    for (const c of chains) {
      const priced = priceAt(city, c, item, item.perPersonWeek * people, p.dislikes);
      if (priced) unitCost = Math.min(unitCost, priced.cost / priced.amount);
    }
    if (!Number.isFinite(unitCost)) { excluded.push({ item, reason: t('not sold in your selected stores') }); continue; }
    allowed.set(item.id, { item, unitCost });
  }
  return { allowed, excluded };
}

/** Cheapest cost of a list across the given chains, item by item, rounding to whole packs. */
export function cheapestTotal(lines: ListLine[], city: CityPrices, chains: ChainId[], dislikes: string[]) {
  return lines.reduce(
    (s, l) => s + Math.min(...chains.map((c) => priceAt(city, c, l.item, l.needed, dislikes)?.cost ?? Infinity)),
    0,
  );
}
