import { CATALOG, type CatalogItem, type Group } from '@/data/catalog';
import type { ChainId, CityPrices, Priority, Profile } from '@/types';

import { priceAt } from './pricing';

export type ListLine = { item: CatalogItem; needed: number; score: number };

export type ExclusionReason = { item: CatalogItem; reason: string };

/** Weekly budget in €, whatever period the user entered. */
export function weeklyBudget(p: Pick<Profile, 'budget'>) {
  return p.budget.period === 'day' ? p.budget.amount * 7 : p.budget.amount;
}

/** Why an item can't be suggested, or null if it's fine. Allergies are strict. */
export function exclusionReason(item: CatalogItem, p: Profile): string | null {
  const allergen = item.allergens.find((a) => p.allergies.includes(a));
  if (allergen) return `allergy: ${allergen}`;
  if (p.diet === 'vegan' && item.animal) return 'vegan';
  if (p.diet === 'vegetarian' && (item.animal === 'meat' || item.animal === 'fish')) return 'vegetarian';
  if (p.diet === 'pescatarian' && item.animal === 'meat') return 'pescatarian';
  const tag = item.tags.find((t) => p.avoid.includes(t));
  if (tag) return `you avoid ${tag}`;
  const dislike = p.dislikes.find((d) => {
    const s = d.trim().toLowerCase();
    return s && (item.en.toLowerCase().includes(s) || item.bg.toLowerCase().includes(s));
  });
  if (dislike) return `you don't eat ${dislike}`;
  if (item.needs && !item.needs.some((a) => p.appliances.includes(a))) return 'needs a cooking appliance you don’t have';
  return null;
}

const RANK_WEIGHTS = [3, 2, 1, 0.5];

export function itemScore(item: CatalogItem, priorities: Priority[]) {
  const ranked = priorities.length ? priorities : (['balanced'] as Priority[]);
  return ranked.reduce((s, pr, i) => s + RANK_WEIGHTS[i] * item.fit[pr], 0) + (item.staple ? 1.5 : 0);
}

/** How many items to pick per food group, shaped by the top priorities. */
function groupQuota(priorities: Priority[]): Record<Group, number> {
  const q: Record<Group, number> = { protein: 2, dairy: 2, carbs: 2, veg: 3, fruit: 2, pantry: 1 };
  const top = priorities.slice(0, 2);
  if (top.includes('protein')) { q.protein += 2; q.dairy += 1; }
  if (top.includes('healthy')) { q.veg += 2; q.fruit += 1; q.pantry += 1; }
  if (top.includes('balanced')) { q.veg += 1; q.carbs += 1; q.protein += 1; }
  if (top.includes('quick')) { q.dairy += 1; }
  return q;
}

/**
 * Build a weekly shopping list that fits the budget.
 * 1. Drop excluded items. 2. Pick the best-scoring items per food group.
 * 3. If the cheapest prices exceed the budget, trim quantities, then drop the lowest-scoring items.
 */
export function generateList(p: Profile, city: CityPrices, chains: ChainId[]) {
  const excluded: ExclusionReason[] = [];
  const candidates: ListLine[] = [];
  const people = Math.max(1, p.household);

  for (const item of CATALOG) {
    const reason = exclusionReason(item, p);
    if (reason) { excluded.push({ item, reason }); continue; }
    const needed = item.perPersonWeek * people;
    const available = chains.some((c) => priceAt(city, c, item, needed, p.dislikes));
    if (!available) { excluded.push({ item, reason: 'not sold in your selected stores' }); continue; }
    candidates.push({ item, needed, score: itemScore(item, p.priorities) });
  }

  const quota = groupQuota(p.priorities);
  const byGroup = new Map<Group, ListLine[]>();
  for (const c of candidates.sort((a, b) => b.score - a.score)) {
    const list = byGroup.get(c.item.group) ?? [];
    if (list.length < quota[c.item.group]) list.push(c);
    byGroup.set(c.item.group, list);
  }
  let lines = [...byGroup.values()].flat();

  // When a protein group is thin (e.g. vegan), give the remaining protein items more weight.
  const proteinCount = lines.filter((l) => l.item.group === 'protein').length;
  if (proteinCount === 1) lines = lines.map((l) => (l.item.group === 'protein' ? { ...l, needed: l.needed * 1.5 } : l));

  const budget = weeklyBudget(p);
  const cheapest = (l: ListLine) =>
    Math.min(...chains.map((c) => priceAt(city, c, l.item, l.needed, p.dislikes)?.cost ?? Infinity));
  const total = () => lines.reduce((s, l) => s + cheapest(l), 0);

  const trimmed: string[] = [];
  // Step 1: reduce quantities of the weakest items by up to 40%.
  if (total() > budget) {
    const weakestFirst = [...lines].sort((a, b) => a.score - b.score);
    for (const l of weakestFirst) {
      if (total() <= budget) break;
      l.needed *= 0.6;
      trimmed.push(l.item.id);
    }
  }
  // Step 2: drop the weakest non-staple items, then staples if still over.
  const dropped: CatalogItem[] = [];
  while (total() > budget && lines.length > 3) {
    const sorted = [...lines].sort((a, b) => Number(!!a.item.staple) - Number(!!b.item.staple) || a.score - b.score);
    const drop = sorted[0];
    lines = lines.filter((l) => l !== drop);
    dropped.push(drop.item);
  }

  return { lines, excluded, dropped, trimmed, budget, overBudget: total() > budget };
}
