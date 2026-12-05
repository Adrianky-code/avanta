import { CATALOG } from '@/data/catalog';
import { RECIPES, type Recipe } from '@/data/recipes';
import type { ChainId, CityPrices, MealSlot, Priority, Profile, Store } from '@/types';

import { RANK_WEIGHTS } from './list';
import { servingCost, type PlannedMeal, type WeekPlan } from './planner';
import { effectivePrice } from './pricing';

// ---------- cheaper swaps (substitutions) ----------

export type Swap = { meal: PlannedMeal; to: Recipe; saving: number };

function fitScore(r: Recipe, plan: WeekPlan, priorities: Priority[]) {
  const ranked = priorities.length ? priorities : (['balanced'] as Priority[]);
  return ranked.reduce((s, pr, i) => s + RANK_WEIGHTS[i] * plan.facts[r.id].fit[pr], 0);
}

/**
 * Meals that have a cheaper recipe for the same slot that serves the user's priorities about
 * as well. Saving is for the whole household, including the leftover lunch of a double batch.
 */
export function cheaperSwaps(plan: WeekPlan, profile: Profile, unitCost: Record<string, number>, max = 3, minSaving = 0.4): Swap[] {
  const people = Math.max(1, profile.household);
  const options: Swap[] = [];
  for (const meal of plan.meals) {
    // premium meals are already paid for from the savings
    if (!meal.recipe || meal.leftover || meal.chosen || meal.skipped || meal.recipe.premium) continue;
    const current = servingCost(plan, meal.recipe.id, unitCost);
    const currentFit = fitScore(meal.recipe, plan, profile.priorities);
    for (const r of RECIPES) {
      if (r.id === meal.recipe.id || r.premium || !r.slots.includes(meal.slot) || !plan.facts[r.id]) continue;
      if (fitScore(r, plan, profile.priorities) < currentFit - 1.5) continue;
      // a double-batch dinner should stay a batch dish so tomorrow's lunch is still covered
      if (meal.servings === 2 && !r.batch) continue;
      // prefer dishes whose ingredients are already on the list
      const newItems = plan.facts[r.id].ingredients.filter((i) => !i.optional && unitCost[i.item.id] == null).length;
      if (newItems > 1) continue;
      const saving = (current - servingCost(plan, r.id, unitCost)) * meal.servings * people;
      if (saving >= minSaving) options.push({ meal, to: r, saving: Math.round(saving * 100) / 100 });
    }
  }
  // biggest savings first, but never the same meal or the same new dish twice
  const out: Swap[] = [];
  const usedMeals = new Set<PlannedMeal>();
  const usedTargets = new Set<string>();
  for (const o of options.sort((a, b) => b.saving - a.saving)) {
    if (usedMeals.has(o.meal) || usedTargets.has(o.to.id)) continue;
    out.push(o);
    usedMeals.add(o.meal);
    usedTargets.add(o.to.id);
    if (out.length === max) break;
  }
  return out;
}

// ---------- cook with what you have ----------

export type Cookable = { recipe: Recipe; have: number; needed: number; missing: string[] };

/**
 * Recipes that use up food already at home: everything required is there, or one item is
 * missing. Single-ingredient snacks are left out. `have` holds catalog item ids.
 */
export function cookWithWhatYouHave(plan: WeekPlan, have: Iterable<string>, max = 4): Cookable[] {
  const at = new Set(have);
  const out: Cookable[] = [];
  for (const r of RECIPES) {
    const f = plan.facts[r.id];
    if (!f) continue;
    const required = f.ingredients.filter((i) => !i.optional).map((i) => i.item.id);
    const missing = required.filter((id) => !at.has(id));
    const got = required.length - missing.length;
    if (got < 2 || missing.length > 1) continue;
    out.push({ recipe: r, have: got, needed: required.length, missing });
  }
  return out.sort((a, b) => a.missing.length - b.missing.length || b.have - a.have || a.recipe.minutes - b.recipe.minutes).slice(0, max);
}

// ---------- price drops ----------

/** Cheapest price per unit of every catalog item at every chain, for comparing day to day. */
export type PriceSnapshot = { date: string; prices: Partial<Record<ChainId, Record<string, number>>> };

export function snapshot(city: CityPrices): PriceSnapshot {
  const prices: PriceSnapshot['prices'] = {};
  for (const [chain, cats] of Object.entries(city.prices) as [ChainId, Record<string, import('@/types').Offer[]>][]) {
    const out: Record<string, number> = {};
    for (const item of CATALOG) {
      let best = Infinity;
      for (const cat of item.cats) {
        for (const o of cats[String(cat)] ?? []) {
          if (o.q && o.u === item.unit) best = Math.min(best, effectivePrice(o) / o.q);
        }
      }
      if (Number.isFinite(best)) out[item.id] = Math.round(best * 100) / 100;
    }
    prices[chain] = out;
  }
  return { date: city.date, prices };
}

export type PriceDrop = { itemId: string; chain: ChainId; from: number; to: number; pct: number };

/** Items (of interest) that got at least `minPct` cheaper at one of the user's chains. */
export function priceDrops(prev: PriceSnapshot, cur: PriceSnapshot, itemIds: string[], chains: ChainId[], minPct = 0.08): PriceDrop[] {
  if (prev.date === cur.date) return [];
  const out: PriceDrop[] = [];
  for (const chain of chains) {
    for (const id of itemIds) {
      const from = prev.prices[chain]?.[id];
      const to = cur.prices[chain]?.[id];
      if (from == null || to == null || to >= from) continue;
      const pct = 1 - to / from;
      if (pct >= minPct) out.push({ itemId: id, chain, from, to, pct });
    }
  }
  return out.sort((a, b) => b.pct - a.pct);
}

// ---------- shop route ----------

/** Visit order for a multi-store plan: nearest store first. Unknown distances go last. */
export function storeOrder(chains: ChainId[], stores: Store[]) {
  const nearest = (c: ChainId) => stores.find((s) => s.chain === c);
  return [...chains].sort((a, b) => (nearest(a)?.distanceKm ?? Infinity) - (nearest(b)?.distanceKm ?? Infinity));
}

export function directionsUrl(store: Pick<Store, 'lat' | 'lon' | 'query'>, travel: Profile['travel']) {
  const mode = travel === 'car' ? 'driving' : travel === 'transit' ? 'transit' : 'walking';
  const to = store.query ? encodeURIComponent(store.query) : `${store.lat},${store.lon}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${to}&travelmode=${mode}`;
}

export type { MealSlot };
