import { ITEM_BY_ID, type CatalogItem } from '@/data/catalog';
import { RECIPES, RECIPE_BY_ID, SLOT_ORDER, type Recipe } from '@/data/recipes';
import type { ChainId, CityPrices, MealSlot, Priority, Profile, Store } from '@/types';

import { likedItems } from './favourites';
import { recommend, type Recommendation } from './optimize';
import { allowedItems, itemScore, RANK_WEIGHTS, weeklyBudget, type ExclusionReason, type ListLine } from './list';
import { formatDate, nameOf } from '@/i18n';

export const DAYS = 7;

export type PlannedMeal = {
  day: number;
  slot: MealSlot;
  /** null when the slot is skipped or nothing fits. */
  recipe: Recipe | null;
  /** Servings cooked per person: 2 for a dinner that also covers tomorrow's lunch. */
  servings: number;
  /** Leftovers from the previous dinner: nothing extra to buy. */
  leftover?: boolean;
  /** The user chose this (swap or skip). */
  chosen?: boolean;
  skipped?: boolean;
  /** Why no recipe could be planned. */
  empty?: boolean;
};

export type RecipeFacts = {
  /** Ingredients the user can buy: required ones plus allowed optional ones. */
  ingredients: { item: CatalogItem; qty: number; optional?: boolean }[];
  /** Per serving. */
  kcal: number;
  protein: number;
  costPerServing: number;
  fit: Record<Priority, number>;
};

export type WeekPlan = {
  meals: PlannedMeal[];
  /** Where to buy the list: the same recommendation the plan's total was checked against. */
  recommendation: Recommendation | null;
  lines: ListLine[];
  excluded: ExclusionReason[];
  budget: number;
  overBudget: boolean;
  /** The planner had to favour cheaper meals to fit the budget. */
  cheaperMeals: boolean;
  /** For each item on the list, the recipes that use it. */
  usage: Record<string, string[]>;
  /** Items the meals need that the user already has at home. */
  fromPantry: ListLine[];
  facts: Record<string, RecipeFacts>;
  /** Premium meals paid for from what the week saves. */
  treats: TreatInfo;
};

export type TreatInfo = {
  /** Premium meals a week the user asked for. */
  wanted: number;
  /** Premium meals in the plan, the user's own picks included. */
  placed: number;
  /** What the planned premium meals add to the shop, €. */
  cost: number;
  /** The most they could add: a share of what the week would save without them. */
  allowance: number;
};

/** Share of the money left in the budget that premium meals may use; the rest stays saved. */
export const TREAT_SHARE = 0.5;

type Ctx = {
  profile: Profile;
  allowed: Map<string, { item: CatalogItem; unitCost: number }>;
  facts: Record<string, RecipeFacts>;
  budgetPerServing: number;
  /** Catalog foods the user likes, with their score bonus per ingredient. */
  liked: Map<string, number>;
  /** Recipes the user marked as liked. */
  likedRecipes: Set<string>;
};

/** A liked recipe scores this much more, and may be cooked once more a week than others. */
export const LIKED_RECIPE_BONUS = 2;

/** A recipe is possible when the kitchen can make it and every required ingredient is allowed. */
function feasible(r: Recipe, p: Profile, allowed: Ctx['allowed']) {
  if (r.needs && !r.needs.some((a) => p.appliances.includes(a))) return false;
  return r.ingredients.every((i) => i.optional || allowed.has(i.item));
}

function recipeFacts(r: Recipe, allowed: Ctx['allowed']): RecipeFacts {
  const ingredients = r.ingredients
    .filter((i) => allowed.has(i.item))
    .map((i) => ({ item: ITEM_BY_ID[i.item], qty: i.qty, optional: i.optional }));
  let kcal = 0, protein = 0, costPerServing = 0, healthy = 0;
  for (const { item, qty } of ingredients) {
    kcal += item.kcal * qty;
    protein += item.protein * qty;
    costPerServing += allowed.get(item.id)!.unitCost * qty;
    healthy += item.fit.healthy;
  }
  const isMain = r.slots.includes('lunch') || r.slots.includes('dinner');
  const groups = new Set(ingredients.filter((i) => !i.optional).map((i) => i.item.group));
  const proteinScale = isMain ? [15, 25, 35] : [6, 12, 18];
  return {
    ingredients,
    kcal: Math.round(kcal),
    protein: Math.round(protein),
    costPerServing,
    fit: {
      quick: r.minutes <= 15 ? 3 : r.minutes <= 30 ? 2 : r.minutes <= 50 ? 1 : 0,
      protein: proteinScale.filter((t) => protein >= t).length,
      healthy: Math.min(3, Math.round(healthy / Math.max(1, ingredients.length) + (ingredients.some((i) => i.item.group === 'veg') ? 0.7 : 0))),
      balanced: isMain
        ? ['protein', 'carbs', 'veg'].filter((g) => groups.has(g as never)).length
        : Math.min(3, groups.size + (groups.has('fruit') || groups.has('veg') ? 1 : 0)),
      tasty: tastiness(r, ingredients),
    },
  };
}

/**
 * 0–3. Premium dishes are 3. Others score on their two best ingredients, plus a little for slow
 * cooking and for dishes with more going on; an everyday dish tops out at 2.
 */
function tastiness(r: Recipe, ingredients: { item: CatalogItem; optional?: boolean }[]) {
  if (r.premium) return 3;
  const best = ingredients.filter((i) => !i.optional).map((i) => i.item.fit.tasty).sort((a, b) => b - a);
  const base = ((best[0] ?? 0) + (best[1] ?? 0)) / 2;
  const extra = (r.minutes >= 40 ? 0.5 : 0) + (ingredients.length >= 5 ? 0.5 : 0);
  return Math.min(2, Math.round(base + extra));
}

type State = {
  /** Times eaten so far (leftovers included), for variety. */
  uses: Record<string, number>;
  /** Times cooked, for the per-week cap. */
  cooks: Record<string, number>;
  lastDay: Record<string, number>;
  bought: Set<string>;
};

/** Uses fresh meat, fish or mushrooms that won't keep until late in the week (no freezer). */
function usesFresh(r: Recipe, ctx: Ctx) {
  return !ctx.profile.appliances.includes('freezer') && ctx.facts[r.id].ingredients.some((i) => !i.optional && i.item.fresh);
}

const FRESH_UNTIL_DAY = 3;

const MAX_USES: Record<MealSlot, number> = { breakfast: 2, lunch: 2, dinner: 2, snack: 3 };

function score(r: Recipe, slot: MealSlot, day: number, s: State, ctx: Ctx, costWeight: number) {
  const f = ctx.facts[r.id];
  const priorities = ctx.profile.priorities.length ? ctx.profile.priorities : (['balanced'] as Priority[]);
  let total = priorities.reduce((sum, pr, i) => sum + RANK_WEIGHTS[i] * f.fit[pr], 0);
  // reuse what's already on the list, avoid adding new items
  let liked = 0;
  for (const i of f.ingredients) {
    if (i.optional) continue;
    total += s.bought.has(i.item.id) ? 0.6 : -0.4;
    liked = Math.max(liked, ctx.liked.get(i.item.id) ?? 0);
  }
  // foods the user likes lead the menu: once per recipe, so one common food doesn't take over the week
  total += liked;
  // recipes the user liked come back more often: a bonus, and a softer repeat penalty
  const likedRecipe = ctx.likedRecipes.has(r.id);
  if (likedRecipe) total += LIKED_RECIPE_BONUS;
  // variety
  const uses = s.uses[r.id] ?? 0;
  total -= (likedRecipe ? 1.5 : 2.5) * uses;
  if (s.lastDay[r.id] === day) total -= 6;
  if (s.lastDay[r.id] === day - 1) total -= 3;
  // fresh meat and fish early in the week (hard rule from day 5, see planOnce)
  if (day === 3 && usesFresh(r, ctx)) total -= 3;
  // cost against the budget
  total -= (costWeight * f.costPerServing) / ctx.budgetPerServing;
  // batch dinners save a cooking session
  if (slot === 'dinner' && r.batch && ctx.profile.meals.includes('lunch')) total += 0.8;
  return total;
}

/** Recipes that can fill a slot, best first. Used for planning and for "swap" suggestions. */
export function candidatesFor(slot: MealSlot, plan: Pick<WeekPlan, 'facts'>, profile: Profile) {
  const priorities = profile.priorities.length ? profile.priorities : (['balanced'] as Priority[]);
  return RECIPES.filter((r) => r.slots.includes(slot) && plan.facts[r.id])
    .map((r) => ({ recipe: r, score: priorities.reduce((s, pr, i) => s + RANK_WEIGHTS[i] * plan.facts[r.id].fit[pr], 0) - plan.facts[r.id].costPerServing }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.recipe);
}

function planOnce(ctx: Ctx, costWeight: number): PlannedMeal[] {
  const p = ctx.profile;
  const slots = SLOT_ORDER.filter((s) => p.meals.includes(s));
  const state: State = { uses: {}, cooks: {}, lastDay: {}, bought: new Set() };
  const meals: PlannedMeal[] = [];
  const prefilled = new Map<string, PlannedMeal>();

  const take = (r: Recipe, day: number, batch: boolean) => {
    state.uses[r.id] = (state.uses[r.id] ?? 0) + (batch ? 2 : 1);
    state.cooks[r.id] = (state.cooks[r.id] ?? 0) + 1;
    state.lastDay[r.id] = batch ? day + 1 : day;
    for (const i of ctx.facts[r.id].ingredients) state.bought.add(i.item.id);
  };

  for (let day = 0; day < DAYS; day++) {
    for (const slot of slots) {
      const key = `${day}:${slot}`;
      const override = p.mealOverrides[key];
      if (override === 'skip') { meals.push({ day, slot, recipe: null, servings: 0, skipped: true, chosen: true }); continue; }
      const pre = prefilled.get(key);
      if (pre && !override) { meals.push(pre); continue; }

      let recipe: Recipe | null = null;
      let chosen = false;
      const forced = override ? RECIPE_BY_ID[override] : undefined;
      if (forced && forced.slots.includes(slot) && ctx.facts[forced.id]) { recipe = forced; chosen = true; }
      if (!recipe) {
        // first try without fresh meat late in the week, then without that rule if nothing fits
        for (const strictFresh of [day > FRESH_UNTIL_DAY, false]) {
          let best = -Infinity;
          for (const r of RECIPES) {
            if (!r.slots.includes(slot) || !ctx.facts[r.id] || r.premium) continue;
            if ((state.cooks[r.id] ?? 0) >= MAX_USES[slot] + (ctx.likedRecipes.has(r.id) ? 1 : 0)) continue;
            if (strictFresh && usesFresh(r, ctx)) continue;
            const sc = score(r, slot, day, state, ctx, costWeight);
            if (sc > best) { best = sc; recipe = r; }
          }
          if (recipe) break;
        }
      }
      if (!recipe) { meals.push({ day, slot, recipe: null, servings: 0, empty: true }); continue; }

      // Cook twice as much at dinner and eat it for lunch tomorrow.
      const nextLunch = `${day + 1}:lunch`;
      const batch = !!(slot === 'dinner' && recipe.batch && day < DAYS - 1 && slots.includes('lunch') && !p.mealOverrides[nextLunch]);
      take(recipe, day, batch);
      meals.push({ day, slot, recipe, servings: batch ? 2 : 1, chosen });
      if (batch) prefilled.set(nextLunch, { day: day + 1, slot: 'lunch', recipe, servings: 0, leftover: true });
    }
  }
  return meals;
}

function toLines(meals: PlannedMeal[], ctx: Ctx) {
  const people = Math.max(1, ctx.profile.household);
  const needs = new Map<string, number>();
  const usage: Record<string, string[]> = {};
  // Optional ingredients are only bought when some meal needs that item anyway:
  // no €3.50 bottle of olive oil for one drizzle.
  const required = new Set<string>();
  for (const m of meals) {
    if (m.recipe && m.servings) for (const i of ctx.facts[m.recipe.id].ingredients) if (!i.optional) required.add(i.item.id);
  }
  for (const m of meals) {
    if (!m.recipe || !m.servings) continue;
    for (const { item, qty, optional } of ctx.facts[m.recipe.id].ingredients) {
      if (optional && !required.has(item.id)) continue;
      needs.set(item.id, (needs.get(item.id) ?? 0) + qty * m.servings * people);
      const names = (usage[item.id] ??= []);
      if (!names.includes(nameOf(m.recipe))) names.push(nameOf(m.recipe));
    }
  }
  const all: ListLine[] = [...needs].map(([id, needed]) => ({
    item: ITEM_BY_ID[id],
    needed: Math.round(needed * 1000) / 1000,
    score: itemScore(ITEM_BY_ID[id], ctx.profile.priorities),
  }));
  const pantry = new Set(ctx.profile.pantry ?? []);
  return { lines: all.filter((l) => !pantry.has(l.item.id)), fromPantry: all.filter((l) => pantry.has(l.item.id)), usage };
}

/**
 * Plan a week of meals and derive the shopping list from it.
 * Meals are chosen slot by slot for priorities, variety, ingredient reuse, freshness and cost.
 * If the list costs more than the budget, the week is re-planned with more weight on cost.
 * The cost is what the recommended store (or two) would charge, the same total Home shows,
 * so pass the stores near the user when they're known.
 */
export function planWeek(p: Profile, city: CityPrices, chains: ChainId[], stores: Store[] = []): WeekPlan {
  const { allowed, excluded } = allowedItems(p, city, chains);
  const facts: Record<string, RecipeFacts> = {};
  for (const r of RECIPES) if (feasible(r, p, allowed)) facts[r.id] = recipeFacts(r, allowed);

  const budget = weeklyBudget(p);
  const servingsPerWeek = Math.max(1, p.meals.length * DAYS * Math.max(1, p.household));
  const ctx: Ctx = { profile: p, allowed, facts, budgetPerServing: Math.max(budget, 1) / servingsPerWeek, liked: likedItems(p), likedRecipes: new Set(p.likedRecipes ?? []) };

  const priced = (meals: PlannedMeal[]): Priced => {
    const { lines, fromPantry, usage } = toLines(meals, ctx);
    const trip = { cityName: p.city?.name, fuel: city.fuel };
    const rec = recommend(lines, city, chains, { dislikes: p.dislikes, stores, travel: p.travel, extraStoreCost: p.extraStoreCost, trip });
    // what the recommended stores don't sell still has to be bought somewhere: count it at its cheapest price
    const elsewhere = (rec?.best.lines ?? []).reduce((s, l) => s + (l.priced ? 0 : (allowed.get(l.line.item.id)?.unitCost ?? 0) * l.line.needed), 0);
    return { meals, recommendation: rec, lines, fromPantry, usage, total: (rec?.best.productTotal ?? 0) + elsewhere, missing: rec?.best.missing ?? 0 };
  };
  const weights = [1.5, 4, 10, 25];
  let result!: Priced;
  for (const w of weights) {
    result = priced(planOnce(ctx, w));
    if (result.total <= budget) {
      const { plan, treats } = addTreats(ctx, result, budget, priced);
      return { ...plan, excluded, budget, overBudget: false, cheaperMeals: w > weights[0], facts, treats };
    }
  }
  const placed = result.meals.filter(isTreat).length;
  return { ...result, excluded, budget, overBudget: true, cheaperMeals: true, facts, treats: { wanted: wantedTreats(p), placed, cost: 0, allowance: 0 } };
}

type Priced = { meals: PlannedMeal[]; recommendation: Recommendation | null; lines: ListLine[]; fromPantry: ListLine[]; usage: Record<string, string[]>; total: number; missing: number };

/** 0–3, whatever was saved. */
function wantedTreats(p: Profile) {
  return Math.max(0, Math.min(3, Math.round(Number(p.treats) || 0)));
}

function isTreat(m: PlannedMeal) {
  return !!(m.recipe?.premium && !m.leftover && !m.skipped);
}

/** Put a premium recipe in a slot. Replacing a double dinner keeps tomorrow's lunch covered. */
function withTreat(meals: PlannedMeal[], index: number, recipe: Recipe): PlannedMeal[] {
  const m = meals[index];
  const lunch = m.servings === 2 ? meals.findIndex((x) => x.leftover && x.day === m.day + 1 && x.slot === 'lunch') : -1;
  return meals.map((x, i) => {
    if (i === index) return { ...x, recipe, servings: lunch >= 0 && recipe.batch ? 2 : 1 };
    if (i === lunch) return recipe.batch ? { ...x, recipe } : { ...x, recipe: m.recipe, servings: 1, leftover: false };
    return x;
  });
}

/** Friday to Sunday: when a special meal is most welcome. */
function isWeekend(planStart: string | undefined, day: number) {
  return [0, 5, 6].includes(planDate(planStart, day).getDay());
}

/**
 * Swap ordinary lunches or dinners for premium recipes, paid for from a share of what the week saves.
 * Each swap must keep the whole shop within that share; the user's own picks count towards the number asked for.
 */
function addTreats(ctx: Ctx, base: Priced, budget: number, priced: (meals: PlannedMeal[]) => Priced): { plan: Priced; treats: TreatInfo } {
  const wanted = wantedTreats(ctx.profile);
  const allowance = Math.max(0, budget - base.total) * TREAT_SHARE;
  const premium = RECIPES.filter((r) => r.premium && ctx.facts[r.id]);
  const priorities = ctx.profile.priorities.length ? ctx.profile.priorities : (['balanced'] as Priority[]);
  let plan = base;
  while (plan.meals.filter(isTreat).length < wanted && premium.length) {
    const treats = plan.meals.filter(isTreat);
    const options: { index: number; recipe: Recipe; score: number }[] = [];
    plan.meals.forEach((m, index) => {
      if (!m.recipe || m.chosen || m.leftover || !m.servings || (m.slot !== 'lunch' && m.slot !== 'dinner')) return;
      // one special meal a day at most, and not two days running
      if (treats.some((x) => Math.abs(x.day - m.day) < 2)) return;
      for (const r of premium) {
        if (!r.slots.includes(m.slot) || treats.some((x) => x.recipe!.id === r.id)) continue;
        // a double dinner either stays double, or its dish moves to tomorrow's lunch
        if (m.servings === 2 && !r.batch && !m.recipe.slots.includes('lunch')) continue;
        if (m.day > FRESH_UNTIL_DAY && usesFresh(r, ctx)) continue;
        const f = ctx.facts[r.id];
        let score = priorities.reduce((sum, pr, i) => sum + RANK_WEIGHTS[i] * f.fit[pr], 0);
        score += Math.max(0, ...f.ingredients.filter((i) => !i.optional).map((i) => ctx.liked.get(i.item.id) ?? 0));
        if (m.slot === 'dinner') score += 2;
        if (ctx.likedRecipes.has(r.id)) score += LIKED_RECIPE_BONUS;
        if (isWeekend(ctx.profile.planStart, m.day)) score += 1.5;
        score -= (0.5 * f.costPerServing) / Math.max(0.5, ctx.budgetPerServing);
        options.push({ index, recipe: r, score });
      }
    });
    options.sort((a, b) => b.score - a.score);
    let next: Priced | null = null;
    for (const o of options.slice(0, 40)) {
      const candidate = priced(withTreat(plan.meals, o.index, o.recipe));
      // a treat must be one the user's stores can sell
      if (candidate.total - base.total <= allowance && candidate.missing <= plan.missing) { next = candidate; break; }
    }
    if (!next) break;
    plan = next;
  }
  return { plan, treats: { wanted, placed: plan.meals.filter(isTreat).length, cost: Math.max(0, plan.total - base.total), allowance } };
}

/** Per-person totals for one day. */
export function dayNutrition(plan: WeekPlan, day: number) {
  let kcal = 0, protein = 0;
  for (const m of plan.meals) {
    if (m.day !== day || !m.recipe) continue;
    kcal += plan.facts[m.recipe.id].kcal;
    protein += plan.facts[m.recipe.id].protein;
  }
  return { kcal, protein };
}

export function todayIndex(planStart: string | undefined, now = new Date()) {
  if (!planStart) return 0;
  const start = new Date(`${planStart}T00:00:00`);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((today.getTime() - start.getTime()) / 86_400_000);
}

export function isoDate(d = new Date()) {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Calendar date of a plan day. */
export function planDate(planStart: string | undefined, day: number) {
  const start = planStart ? new Date(`${planStart}T00:00:00`) : new Date();
  return new Date(start.getFullYear(), start.getMonth(), start.getDate() + day);
}

export function dayLabel(planStart: string | undefined, day: number, style: 'short' | 'long' = 'short') {
  const d = planDate(planStart, day);
  return formatDate(d, style === 'short' ? { weekday: 'short' } : { weekday: 'long', day: 'numeric', month: 'short' });
}

/** Cost of one serving, using the prices at the recommended stores when known. */
export function servingCost(plan: WeekPlan, recipeId: string, unitCost: Record<string, number>) {
  const f = plan.facts[recipeId];
  if (!f) return 0;
  let total = 0;
  for (const i of f.ingredients) {
    const u = unitCost[i.item.id];
    if (u == null) {
      if (i.optional) continue; // optional and not bought this week
      return f.costPerServing;
    }
    total += u * i.qty;
  }
  return total;
}
