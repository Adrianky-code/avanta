/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import feed from '@/data/bundled-feed.json';
import { ITEM_BY_ID } from '@/data/catalog';
import { RECIPES } from '@/data/recipes';
import type { CityPrices, Profile } from '@/types';

import { exclusionReason, weeklyBudget } from './list';
import { recommend } from './optimize';
import { candidatesFor, dayNutrition, planWeek, todayIndex } from './planner';
import { priceAt } from './pricing';

const sofia = JSON.parse((feed as unknown as { bundled: Record<string, string> }).bundled['68134']) as CityPrices;

const base: Profile = {
  onboarded: true,
  budget: { period: 'week', amount: 50 },
  household: 1,
  radiusKm: 5,
  chains: ['lidl', 'kaufland', 'billa', 'tmarket', 'fantastico'],
  appliances: ['airfryer', 'stove_electric'],
  diet: 'omnivore',
  avoid: ['pork'],
  allergies: [],
  dislikes: [],
  priorities: ['protein', 'healthy'],
  travel: 'walk',
  extraStoreCost: 3,
  meals: ['breakfast', 'lunch', 'dinner'],
  mealOverrides: {},
  pantry: [],
  favourites: [],
  oftenBought: [],
};

const recipeItems = (id: string) => RECIPES.find((r) => r.id === id)!.ingredients.map((i) => ITEM_BY_ID[i.item]);

test('recipes only use catalog items', () => {
  for (const r of RECIPES) for (const i of r.ingredients) assert.ok(ITEM_BY_ID[i.item], `${r.id}: ${i.item}`);
});

test('brief example: €50/week, high protein, no pork: full week within budget', () => {
  const plan = planWeek(base, sofia, base.chains);
  assert.equal(plan.meals.length, 21);
  assert.ok(plan.meals.every((m) => m.recipe), 'every slot has a meal');
  const items = plan.meals.flatMap((m) => recipeItems(m.recipe!.id));
  assert.ok(!items.some((i) => i.tags.includes('pork')), 'no pork');
  assert.equal(plan.overBudget, false);

  const rec = recommend(plan.lines, sofia, base.chains, { dislikes: [], stores: [], travel: 'walk', extraStoreCost: 3 })!;
  assert.ok(rec.best.productTotal <= 50, `total ${rec.best.productTotal}`);
  const protein = [0, 1, 2, 3, 4, 5, 6].map((d) => dayNutrition(plan, d).protein);
  console.log(
    '\n' + [0, 1, 2, 3, 4, 5, 6].map((d) => `day ${d}: ` + plan.meals.filter((m) => m.day === d).map((m) => `${m.recipe!.en}${m.leftover ? ' (leftovers)' : ''}`).join(' | ')).join('\n') +
      `\nprotein/day: ${protein.join(', ')} g · list ${plan.lines.length} items · €${rec.best.productTotal} at ${rec.best.chains.join('+')}`,
  );
});

test('batch dinners become next-day lunch and are only bought once', () => {
  const plan = planWeek(base, sofia, base.chains);
  const leftovers = plan.meals.filter((m) => m.leftover);
  assert.ok(leftovers.length > 0);
  for (const l of leftovers) {
    const dinner = plan.meals.find((m) => m.day === l.day - 1 && m.slot === 'dinner')!;
    assert.equal(dinner.recipe!.id, l.recipe!.id);
    assert.equal(dinner.servings, 2);
    assert.equal(l.servings, 0);
  }
});

test('fresh meat is not planned late in the week without a freezer', () => {
  const plan = planWeek(base, sofia, base.chains);
  for (const m of plan.meals) {
    if (m.day < 4 || m.leftover || !m.recipe) continue;
    const fresh = plan.facts[m.recipe.id].ingredients.some((i) => !i.optional && i.item.fresh);
    assert.ok(!fresh, `day ${m.day} ${m.recipe.id}`);
  }
});

test('allergies, vegan diet and kitchen are respected in every meal', () => {
  const p: Profile = { ...base, diet: 'vegan', allergies: ['gluten'], appliances: ['stove_gas'] };
  const plan = planWeek(p, sofia, p.chains);
  for (const m of plan.meals) {
    if (!m.recipe) continue;
    for (const i of plan.facts[m.recipe.id].ingredients) {
      assert.equal(i.item.animal, undefined, `${m.recipe.id}: ${i.item.id}`);
      assert.ok(!i.item.allergens.includes('gluten'), `${m.recipe.id}: ${i.item.id}`);
    }
    assert.ok(!m.recipe.needs || m.recipe.needs.includes('stove_gas'), m.recipe.id);
  }
  for (const l of plan.lines) assert.equal(l.item.animal, undefined);
});

test('a tight budget picks cheaper meals', () => {
  const generous = planWeek({ ...base, budget: { period: 'week', amount: 200 } }, sofia, base.chains);
  const tight = planWeek({ ...base, budget: { period: 'week', amount: 18 } }, sofia, base.chains);
  const cost = (plan: typeof tight) =>
    plan.lines.reduce((s, l) => s + Math.min(...base.chains.map((c) => priceAt(sofia, c, l.item, l.needed)?.cost ?? Infinity)), 0);
  assert.ok(tight.cheaperMeals);
  assert.ok(cost(tight) < cost(generous), `${cost(tight)} < ${cost(generous)}`);
});

test('household size scales the list', () => {
  const one = planWeek(base, sofia, base.chains);
  const three = planWeek({ ...base, household: 3, budget: { period: 'week', amount: 150 } }, sofia, base.chains);
  const eggs = (p: typeof one) => p.lines.find((l) => l.item.id === 'eggs')?.needed ?? 0;
  if (eggs(one)) assert.ok(eggs(three) > eggs(one));
});

test('only planned meal slots are filled', () => {
  const plan = planWeek({ ...base, meals: ['dinner'] }, sofia, base.chains);
  assert.equal(plan.meals.length, 7);
  assert.ok(plan.meals.every((m) => m.slot === 'dinner' && !m.leftover));
});

test('swaps and skips are honoured and change the list', () => {
  const plan = planWeek(base, sofia, base.chains);
  const alt = candidatesFor('dinner', plan, base).find((r) => r.id !== plan.meals.find((m) => m.day === 0 && m.slot === 'dinner')!.recipe!.id)!;
  const swapped = planWeek({ ...base, mealOverrides: { '0:dinner': alt.id, '2:breakfast': 'skip' } }, sofia, base.chains);
  assert.equal(swapped.meals.find((m) => m.day === 0 && m.slot === 'dinner')!.recipe!.id, alt.id);
  assert.ok(swapped.meals.find((m) => m.day === 2 && m.slot === 'breakfast')!.skipped);
  // an override that's no longer possible (e.g. new allergy) is ignored
  const stale = planWeek({ ...base, allergies: ['egg'], mealOverrides: { '0:breakfast': 'scrambled_eggs' } }, sofia, base.chains);
  assert.notEqual(stale.meals[0].recipe?.id, 'scrambled_eggs');
});

test('appliances: no cooking appliance means no raw chicken or rice', () => {
  const p: Profile = { ...base, appliances: ['fridge'] };
  assert.ok(exclusionReason(ITEM_BY_ID.chicken_breast, p));
  assert.ok(exclusionReason(ITEM_BY_ID.rice, p));
  assert.equal(exclusionReason(ITEM_BY_ID.yogurt, p), null);
  const plan = planWeek(p, sofia, p.chains);
  assert.ok(plan.meals.every((m) => !m.recipe || !m.recipe.needs || m.recipe.needs.includes('fridge')));
});

test('daily budget converts to weekly; plan day index', () => {
  assert.equal(weeklyBudget({ budget: { period: 'day', amount: 20 } }), 140);
  assert.equal(todayIndex('2026-12-01', new Date(2026, 11, 3, 15)), 2);
});

test('dislikes filter product offers by name', () => {
  const all = priceAt(sofia, 'kaufland', ITEM_BY_ID.yogurt, 1.2)!;
  const firstWord = all.offer.n.split(/\s+/)[0];
  const filtered = priceAt(sofia, 'kaufland', ITEM_BY_ID.yogurt, 1.2, [firstWord]);
  assert.notEqual(filtered?.offer.n, all.offer.n);
});

test('a far second store is not worth it by car', () => {
  const plan = planWeek(base, sofia, ['lidl', 'kaufland']);
  const far = [
    { id: 'a', chain: 'lidl' as const, name: 'Lidl', lat: 0, lon: 0, distanceKm: 0.5 },
    { id: 'b', chain: 'kaufland' as const, name: 'Kaufland', lat: 0, lon: 0, distanceKm: 40 },
  ];
  const rec = recommend(plan.lines, sofia, ['lidl', 'kaufland'], { dislikes: [], stores: far, travel: 'car', extraStoreCost: 3 })!;
  assert.equal(rec.best.chains.length, 1);
});

test('optional ingredients are not bought on their own', () => {
  const plan = planWeek(base, sofia, base.chains);
  for (const l of plan.lines) {
    const requiredSomewhere = plan.meals.some(
      (m) => m.recipe && m.servings && plan.facts[m.recipe.id].ingredients.some((i) => i.item.id === l.item.id && !i.optional),
    );
    assert.ok(requiredSomewhere, l.item.id);
  }
});

const mealsUsing = (plan: ReturnType<typeof planWeek>, itemId: string) =>
  plan.meals.filter((m) => m.recipe && m.servings && plan.facts[m.recipe.id].ingredients.some((i) => !i.optional && i.item.id === itemId)).length;

test('favourites lead the menu, within the budget', () => {
  const p: Profile = { ...base, priorities: ['balanced'] };
  for (const [entry, id] of [['пилешки бутчета', 'chicken_legs'], ['яйца', 'eggs'], ['банани', 'bananas']]) {
    const without = mealsUsing(planWeek(p, sofia, p.chains), id);
    const often = planWeek({ ...p, oftenBought: [entry] }, sofia, p.chains);
    const fav = planWeek({ ...p, favourites: [entry] }, sofia, p.chains);
    assert.ok(mealsUsing(fav, id) > without, `${entry}: ${mealsUsing(fav, id)} vs ${without}`);
    assert.ok(mealsUsing(fav, id) >= mealsUsing(often, id), entry);
    assert.equal(fav.overBudget, false, entry);
  }
});

test('a favourite the user excluded stays out of the menu', () => {
  const plan = planWeek({ ...base, diet: 'vegetarian', favourites: ['пиле'] }, sofia, base.chains);
  for (const m of plan.meals) {
    if (m.recipe) assert.ok(!plan.facts[m.recipe.id].ingredients.some((i) => i.item.animal === 'meat'), m.recipe.id);
  }
});

test('only chains with a store inside the search radius are recommended, once stores are known', () => {
  const plan = planWeek(base, sofia, base.chains);
  const lidlOnly = [{ id: 'n1', chain: 'lidl' as const, name: 'Lidl', lat: 0, lon: 0, distanceKm: 0.7 }];
  const rec = recommend(plan.lines, sofia, base.chains, { dislikes: [], stores: lidlOnly, travel: 'walk', extraStoreCost: 3 })!;
  assert.deepEqual(rec.best.chains, ['lidl']);
  // stores not loaded (offline, no location): every chain in town can be suggested
  const any = recommend(plan.lines, sofia, base.chains, { dislikes: [], stores: [], travel: 'walk', extraStoreCost: 3 })!;
  assert.ok(any.best.chains.length >= 1);
});

test('premium meals are off unless asked for', () => {
  const plan = planWeek({ ...base, budget: { period: 'week', amount: 90 } }, sofia, base.chains);
  assert.ok(!plan.meals.some((m) => m.recipe?.premium), 'no premium meals by default');
  assert.equal(plan.treats.placed, 0);
});

test('premium meals use only part of what the week saves', () => {
  const roomy = { ...base, avoid: [], budget: { period: 'week' as const, amount: 90 } };
  const without = planWeek(roomy, sofia, base.chains);
  const plan = planWeek({ ...roomy, treats: 2 }, sofia, base.chains);
  const treats = plan.meals.filter((m) => m.recipe?.premium);
  assert.equal(treats.length, 2, 'two treats placed');
  assert.ok(treats.every((m) => m.slot === 'lunch' || m.slot === 'dinner'));
  assert.ok(Math.abs(treats[0].day - treats[1].day) >= 2, 'spread over the week');
  const shop = (plan: typeof without) => recommend(plan.lines, sofia, base.chains, { dislikes: [], stores: [], travel: base.travel, extraStoreCost: base.extraStoreCost })!.best.productTotal;
  const saved = 90 - shop(without);
  assert.ok(Math.abs(plan.treats.allowance - saved / 2) < 1e-9, 'half of what the week saves');
  // can be 0: the treat may use food already on the list, or tip the shop to a cheaper pair of stores
  assert.ok(plan.treats.cost >= 0 && plan.treats.cost <= plan.treats.allowance + 1e-9, `extra ${plan.treats.cost}`);
  assert.equal(plan.overBudget, false);
  assert.ok(shop(plan) <= 90, 'the recommended shop stays within budget');
});

test('premium meals never push the week over budget', () => {
  const tight = planWeek({ ...base, budget: { period: 'week', amount: 32 }, treats: 3 }, sofia, base.chains);
  const rec = recommend(tight.lines, sofia, base.chains, { dislikes: [], stores: [], travel: 'walk', extraStoreCost: 3 });
  if (rec) assert.ok(tight.overBudget || rec.best.productTotal <= 32 + 1e-9);
  assert.ok(tight.treats.placed <= tight.treats.wanted);
});

test('premium meals respect the diet', () => {
  const plan = planWeek({ ...base, diet: 'vegetarian', budget: { period: 'week', amount: 90 }, treats: 3 }, sofia, base.chains);
  const items = plan.meals.filter((m) => m.recipe).flatMap((m) => recipeItems(m.recipe!.id).filter((_, i) => !m.recipe!.ingredients[i].optional));
  assert.ok(!items.some((i) => i.animal === 'meat' || i.animal === 'fish'));
});

test('premium recipes can be picked by hand', () => {
  const plan = planWeek({ ...base, avoid: [], budget: { period: 'week', amount: 90 } }, sofia, base.chains);
  const options = candidatesFor('dinner', plan, base);
  assert.ok(options.some((r) => r.premium), 'swap list offers premium recipes');
});

test('every recipe is a real portion for one adult', () => {
  // light dishes served with bread on the side, and plain vegetable dishes
  const light = new Set(['chicken_salad', 'eggs_panagyurski', 'carrot_sticks']);
  const ranges = { breakfast: [250, 650], main: [400, 950], snack: [80, 350] } as const;
  for (const r of RECIPES) {
    if (light.has(r.id)) continue;
    const kcal = r.ingredients.filter((i) => !i.optional).reduce((s, i) => s + ITEM_BY_ID[i.item].kcal * i.qty, 0);
    const kind = r.slots.includes('lunch') || r.slots.includes('dinner') ? 'main' : r.slots[0] === 'snack' ? 'snack' : 'breakfast';
    const [lo, hi] = ranges[kind];
    assert.ok(kcal >= lo && kcal <= hi, `${r.id}: ${Math.round(kcal)} kcal for a ${kind}`);
  }
});

test('"Tastier" picks richer everyday meals and plans premium ones from the savings', () => {
  const plain = planWeek({ ...base, budget: { period: 'week', amount: 70 }, priorities: ['balanced'] }, sofia, base.chains);
  const tasty = planWeek({ ...base, budget: { period: 'week', amount: 70 }, priorities: ['tasty', 'balanced'], treats: 2 }, sofia, base.chains);
  const richness = (p: typeof plain) => {
    const cooked = p.meals.filter((m) => m.recipe && !m.leftover && !m.recipe.premium && (m.slot === 'lunch' || m.slot === 'dinner'));
    return cooked.reduce((s, m) => s + p.facts[m.recipe!.id].fit.tasty, 0) / cooked.length;
  };
  assert.ok(richness(tasty) > richness(plain), `${richness(tasty)} vs ${richness(plain)}`);
  assert.ok(tasty.treats.placed >= 1);
  assert.equal(tasty.overBudget, false);
  assert.ok(tasty.recommendation!.best.productTotal <= 70);
});

test('a liked recipe comes back more often, but never against the diet or the budget', () => {
  const profile = { ...base, budget: { period: 'week' as const, amount: 70 }, priorities: ['balanced' as const] };
  const count = (p: ReturnType<typeof planWeek>, id: string) => p.meals.filter((m) => m.recipe?.id === id && !m.leftover).length;
  const plain = planWeek(profile, sofia, base.chains);
  // a dish the plain plan barely uses
  const pick = ['chicken_steak_salad', 'kyufte_shopska', 'protein_bowl', 'chicken_sach'].sort((a, b) => count(plain, a) - count(plain, b))[0];
  const liked = planWeek({ ...profile, likedRecipes: [pick] }, sofia, base.chains);
  assert.ok(count(liked, pick) >= 2, `${pick}: ${count(plain, pick)} → ${count(liked, pick)}`);
  assert.ok(count(liked, pick) > count(plain, pick));
  assert.equal(liked.overBudget, false);
  // a liked meat dish stays out of a vegetarian week
  const veg = planWeek({ ...profile, diet: 'vegetarian', likedRecipes: [pick] }, sofia, base.chains);
  assert.equal(count(veg, pick), 0);
});
