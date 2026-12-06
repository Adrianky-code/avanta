/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import feed from '@/data/bundled-feed.json';
import type { CityPrices, Profile } from '@/types';

import { cheaperSwaps, cookWithWhatYouHave, directionsUrl, priceDrops, snapshot, storeOrder } from './extras';
import { recommend } from './optimize';
import { planWeek, servingCost } from './planner';

const sofia = JSON.parse((feed as unknown as { bundled: Record<string, string> }).bundled['68134']) as CityPrices;
const base: Profile = {
  onboarded: true, budget: { period: 'week', amount: 80 }, household: 2, radiusKm: 5,
  chains: ['lidl', 'kaufland', 'billa', 'tmarket', 'fantastico'], appliances: ['airfryer', 'stove_electric', 'oven'],
  diet: 'omnivore', avoid: [], allergies: [], dislikes: [], priorities: ['healthy', 'balanced'],
  travel: 'walk', extraStoreCost: 3, meals: ['breakfast', 'lunch', 'dinner'], mealOverrides: {}, pantry: [], favourites: [], oftenBought: [],
};

function unitCosts(p: Profile) {
  const plan = planWeek(p, sofia, p.chains);
  const rec = recommend(plan.lines, sofia, p.chains, { dislikes: [], stores: [], travel: 'walk', extraStoreCost: 3 })!;
  const unitCost: Record<string, number> = {};
  for (const l of rec.best.lines) if (l.priced) unitCost[l.line.item.id] = l.priced.cost / l.priced.amount;
  return { plan, unitCost };
}

test('pantry items are planned for but not bought, and free up budget', () => {
  const without = planWeek(base, sofia, base.chains);
  const have = without.lines.slice(0, 2).map((l) => l.item.id);
  const withPantry = planWeek({ ...base, pantry: have }, sofia, base.chains);
  for (const id of have) {
    assert.ok(!withPantry.lines.some((l) => l.item.id === id), `${id} not on list`);
  }
  assert.ok(withPantry.fromPantry.length >= 1);
});

test('cheaper swaps really are cheaper, fit the slot and apply as overrides', () => {
  const { plan, unitCost } = unitCosts(base);
  const swaps = cheaperSwaps(plan, base, unitCost);
  for (const s of swaps) {
    assert.ok(s.to.slots.includes(s.meal.slot));
    assert.ok(servingCost(plan, s.to.id, unitCost) < servingCost(plan, s.meal.recipe!.id, unitCost));
    assert.ok(s.saving >= 0.4);
  }
  if (swaps[0]) {
    const s = swaps[0];
    const applied = planWeek({ ...base, mealOverrides: { [`${s.meal.day}:${s.meal.slot}`]: s.to.id } }, sofia, base.chains);
    assert.equal(applied.meals.find((m) => m.day === s.meal.day && m.slot === s.meal.slot)!.recipe!.id, s.to.id);
  }
  console.log(swaps.map((s) => `day ${s.meal.day} ${s.meal.slot}: ${s.meal.recipe!.en} → ${s.to.en} saves €${s.saving}`).join('\n'));
});

test('price drops compare two report days for the items you buy', () => {
  const cur = snapshot(sofia);
  assert.ok(cur.prices.lidl?.chicken_breast);
  const prev = { date: '2026-12-01', prices: { lidl: { ...cur.prices.lidl, chicken_breast: cur.prices.lidl!.chicken_breast * 1.25, eggs: 0.01 } } };
  const drops = priceDrops(prev, cur, ['chicken_breast', 'eggs'], ['lidl']);
  assert.equal(drops.length, 1, 'eggs got dearer, not cheaper');
  assert.equal(drops[0].itemId, 'chicken_breast');
  assert.ok(Math.abs(drops[0].pct - 0.2) < 0.01);
  assert.deepEqual(priceDrops(cur, cur, ['chicken_breast'], ['lidl']), [], 'same day: no drops');
});

test('route visits the nearest store first; directions use the travel mode', () => {
  const stores = [
    { id: '1', chain: 'kaufland' as const, name: 'K', lat: 1, lon: 2, distanceKm: 3 },
    { id: '2', chain: 'lidl' as const, name: 'L', lat: 3, lon: 4, distanceKm: 0.8 },
  ];
  assert.deepEqual(storeOrder(['kaufland', 'lidl', 'billa'], stores), ['lidl', 'kaufland', 'billa']);
  assert.match(directionsUrl(stores[1], 'car'), /destination=3,4&travelmode=driving/);
});

test('cook with what you have: full matches first, at most one missing item', () => {
  const plan = planWeek(base, sofia, base.chains);
  const have = ['eggs', 'tomatoes', 'onions', 'white_cheese', 'bread', 'oil'];
  const found = cookWithWhatYouHave(plan, have, 10);
  assert.ok(found.length > 0);
  for (const c of found) {
    assert.ok(c.missing.length <= 1, c.recipe.id);
    assert.ok(c.have >= 2);
    assert.ok(c.missing.every((id) => !have.includes(id)));
  }
  assert.ok(found.some((c) => c.recipe.id === 'mish_mash' && c.missing.length === 0), found.map((c) => c.recipe.id).join());
  const missingCounts = found.map((c) => c.missing.length);
  assert.deepEqual(missingCounts, [...missingCounts].sort((a, b) => a - b));
  assert.deepEqual(cookWithWhatYouHave(plan, []), []);
});

test('promo end labels', async () => {
  const { promoEndLabel, promoEndsSoon } = await import('./pricing');
  const now = new Date(2026, 11, 4, 15, 0);
  const o = { n: 'x', p: 2, pp: 1.5 };
  assert.equal(promoEndLabel({ ...o, pe: '2026-12-04' }, now), 'Ends today');
  assert.equal(promoEndLabel({ ...o, pe: '2026-12-05' }, now), 'Ends tomorrow');
  assert.equal(promoEndLabel({ ...o, pe: '2026-12-03' }, now), 'Promo may have ended');
  assert.match(promoEndLabel({ ...o, pe: '2026-12-07' }, now)!, /^Until .*7 Dec/);
  assert.match(promoEndLabel({ ...o, pe: '2026-12-09', pb: 1 }, now)!, /^Brochure until/);
  assert.equal(promoEndLabel({ n: 'x', p: 2, pe: '2026-12-07' }, now), null);
  assert.equal(promoEndsSoon({ ...o, pe: '2026-12-05' }, now), true);
  assert.equal(promoEndsSoon({ ...o, pe: '2026-12-07' }, now), false);
});

test('new chains are found by name, and old profiles get them', async () => {
  const { chainOf } = await import('@/services/stores');
  const { migrateProfile } = await import('@/state/profile');
  assert.equal(chainOf({ name: 'Бурлекс Хали' }), 'burlex');
  assert.equal(chainOf({ name: 'KAM Market' }), 'kam');
  assert.equal(chainOf({ name: 'Магазин КАМ' }), 'kam');
  assert.equal(chainOf({ name: 'Камелия' }), null);
  assert.equal(chainOf({ name: 'CBA Сладур' }), null);
  assert.deepEqual(migrateProfile({ chains: ['lidl', 'kaufland', 'billa', 'tmarket', 'fantastico'] }).chains.slice(-2), ['burlex', 'kam']);
  assert.deepEqual(migrateProfile({ chains: ['lidl'] }).chains, ['lidl']);
});

test('ended promos fall back to the shelf price; running ones stay', async () => {
  const { withoutEndedPromos, rowsWithoutEndedPromos, priceAt } = await import('./pricing');
  const { ITEM_BY_ID } = await import('@/data/catalog');
  const rice = ITEM_BY_ID.rice;
  const cat = String(rice.cats[0]);
  const city = {
    date: '2026-12-01',
    ekatte: '1',
    prices: {
      lidl: { [cat]: [{ n: 'Ориз 1 кг', p: 2, pp: 1.2, pe: '2026-12-03', q: 1, u: rice.unit }] },
      billa: { [cat]: [{ n: 'Ориз 1 кг', p: 2.1, pp: 1.5, pe: '2026-12-09', q: 1, u: rice.unit }] },
    },
  };
  const now = withoutEndedPromos(city, '2026-12-06');
  assert.equal(priceAt(now, 'lidl', rice, 1)!.cost, 2);
  assert.equal(priceAt(now, 'lidl', rice, 1)!.promo, false);
  assert.equal(priceAt(now, 'billa', rice, 1)!.cost, 1.5);
  // on the promo's last day it still counts, and nothing is copied when nothing ended
  assert.equal(withoutEndedPromos(city, '2026-12-03'), city);
  const rows: import('@/types').ProductRow[] = [['lidl', 1, 'a', 2, 1, '2026-12-03'], ['billa', 1, 'b', 3, 2, '2026-12-09', 1], ['kam', 1, 'c', 4, null, null]];
  assert.deepEqual(rowsWithoutEndedPromos(rows, '2026-12-06').map((r) => r[4]), [null, 2, null]);
});

test('a damaged saved profile keeps its valid settings and drops the rest', async () => {
  const { migrateProfile, DEFAULT_PROFILE } = await import('@/state/profile');
  const p = migrateProfile({
    onboarded: true,
    budget: { period: 'month', amount: Number.NaN },
    household: 'two',
    allergies: ['gluten', 'peanut', 'fish', 'gluten'],
    chains: 'lidl',
    diet: 'keto',
    dislikes: ['маслини', 5, ''],
    mealOverrides: { '2:dinner': 'skip', 'x': 'y', '3:lunch': 7 },
    planStart: 'yesterday',
    treats: 9,
    likedRecipes: ['kyufte_shopska', 'no_such_dish', 3],
    city: { ekatte: '14218', name: 'Габрово' },
    location: { lat: 'a', lon: 2 },
  } as never);
  assert.equal(p.onboarded, true);
  assert.deepEqual(p.budget, DEFAULT_PROFILE.budget);
  assert.equal(p.household, 1);
  assert.deepEqual(p.allergies, ['gluten', 'fish']);
  assert.deepEqual(p.chains, DEFAULT_PROFILE.chains);
  assert.equal(p.diet, 'omnivore');
  assert.deepEqual(p.dislikes, ['маслини']);
  assert.deepEqual(p.mealOverrides, { '2:dinner': 'skip' });
  assert.equal(p.planStart, undefined);
  assert.equal(p.treats, 0);
  assert.deepEqual(p.likedRecipes, ['kyufte_shopska']);
  assert.deepEqual(p.city, { ekatte: '14218', name: 'Габрово' });
  assert.equal(p.location, undefined);
  // a sound profile comes back unchanged
  const good = { ...DEFAULT_PROFILE, onboarded: true, planStart: '2026-12-01', city: { ekatte: '14218', name: 'Габрово' }, location: { lat: 42.87, lon: 25.32, ekatte: '14218' }, lang: 'bg' as const, treats: 2, likedRecipes: ['protein_bowl'] };
  assert.deepEqual(migrateProfile(good), good);
});

test('saved budgets are kept within what the budget field accepts', async () => {
  const { migrateProfile } = await import('@/state/profile');
  const { maxBudget, parseEuro } = await import('./budget');
  assert.deepEqual(migrateProfile({ budget: { period: 'day', amount: 12.345 } }).budget, { period: 'day', amount: 12.35 });
  // a daily amount above the daily limit falls back to the default week's share
  assert.deepEqual(migrateProfile({ budget: { period: 'day', amount: 2000 } }).budget, { period: 'day', amount: 9 });
  assert.deepEqual(migrateProfile({ budget: { period: 'week', amount: 2000 } }).budget, { period: 'week', amount: 2000 });
  // the largest daily budget, switched to weekly, is still one the field accepts
  assert.equal(parseEuro(String(maxBudget('day') * 7), maxBudget('week')), 7000);
});
