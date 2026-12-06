/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import feed from '@/data/bundled-feed.json';
import type { CityPrices, Profile, Purchase } from '@/types';

import { dayOfWeek, estimateShop, monthReport, reportMonths, summarizeWeek, totalSaved, weekOf, weeklyHistory } from './budget';
import { recommend } from './optimize';
import { planWeek } from './planner';

const now = new Date(2026, 11, 10, 18); // Thu 10 Dec 2026
const planStart = '2026-12-03'; // budget weeks run Thu–Wed
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m, d, h).toISOString();

const purchases: Purchase[] = [
  { id: '1', date: at(2026, 11, 3), chain: 'lidl', amount: 20, saved: 2 },
  { id: '2', date: at(2026, 11, 5), chain: 'kaufland', amount: 15.5, saved: 1 },
  { id: '3', date: at(2026, 11, 9, 23), chain: 'other', amount: 5 }, // Wed late evening: still week 0
  { id: '4', date: at(2026, 11, 10, 8), chain: 'lidl', amount: 30 }, // Thu: week 1
  { id: '5', date: at(2026, 10, 28), chain: 'billa', amount: 60 }, // before the plan: week -1
];

test('weeks start on the plan weekday', () => {
  assert.equal(weekOf(new Date(2026, 11, 3), planStart, now), 0);
  assert.equal(weekOf(new Date(2026, 11, 9, 23), planStart, now), 0);
  assert.equal(weekOf(new Date(2026, 11, 10), planStart, now), 1);
  assert.equal(weekOf(new Date(2026, 11, 2), planStart, now), -1);
  assert.equal(dayOfWeek(new Date(2026, 11, 2), planStart, now), 6);
  assert.equal(dayOfWeek(new Date(2026, 11, 5), planStart, now), 2);
});

test('week summary adds up spending, days, stores and savings', () => {
  const s = summarizeWeek(purchases, planStart, 0, 50, now);
  assert.equal(s.spent, 40.5);
  assert.equal(s.remaining, 9.5);
  assert.deepEqual(s.byDay, [20, 0, 15.5, 0, 0, 0, 5]);
  assert.deepEqual(s.byStore.map((x) => x.chain), ['lidl', 'kaufland', 'other']);
  assert.equal(s.saved, 3);
  assert.equal(s.purchases[0].id, '3', 'newest first');
});

test('history runs from the first purchase week and flags weeks over budget', () => {
  const h = weeklyHistory(purchases, planStart, 50, 1, 8, now);
  assert.deepEqual(h.map((w) => [w.week, w.spent, w.within]), [[-1, 60, false], [0, 40.5, true], [1, 30, true]]);
  assert.deepEqual(weeklyHistory([], planStart, 50, 1, 8, now), []);
  assert.equal(totalSaved(purchases), 3);
});

test('shop estimate uses the recommended store and saves vs the average store', () => {
  const sofia = JSON.parse((feed as unknown as { bundled: Record<string, string> }).bundled['68134']) as CityPrices;
  const profile: Profile = {
    onboarded: true, budget: { period: 'week', amount: 50 }, household: 1, radiusKm: 5,
    chains: ['lidl', 'kaufland', 'billa', 'tmarket', 'fantastico'], appliances: ['airfryer', 'stove_electric'],
    diet: 'omnivore', avoid: ['pork'], allergies: [], dislikes: [], priorities: ['protein', 'healthy'],
    travel: 'walk', extraStoreCost: 3, meals: ['breakfast', 'lunch', 'dinner'], mealOverrides: {}, pantry: [], favourites: [], oftenBought: [],
  };
  const plan = planWeek(profile, sofia, profile.chains);
  const rec = recommend(plan.lines, sofia, profile.chains, { dislikes: [], stores: [], travel: 'walk', extraStoreCost: 3 })!;
  const chain = rec.best.chains[0];
  const ids = rec.best.lines.filter((l) => l.priced?.chain === chain).map((l) => l.line.item.id);
  const est = estimateShop(rec, chain, ids);
  const subtotal = rec.best.lines.filter((l) => l.priced?.chain === chain).reduce((s, l) => s + l.priced!.cost, 0);
  assert.equal(est.estimated, Math.round(subtotal * 100) / 100);
  assert.ok(est.saved > 0, `saved ${est.saved}`);
  assert.deepEqual(estimateShop(rec, chain, []), { estimated: 0, saved: 0 });
});

test('month report: spending, savings and pace against the monthly share of the budget', () => {
  const r = monthReport(purchases, 2026, 11, 70, now);
  assert.equal(r.days, 31);
  assert.equal(r.elapsed, 10);
  assert.equal(r.budget, 310); // 70 a week over 31 days
  assert.equal(r.spent, 70.5);
  assert.equal(r.saved, 3);
  assert.equal(r.shops, 4);
  assert.equal(r.averageShop, 17.63);
  assert.deepEqual(r.byStore.map((s) => s.chain), ['lidl', 'kaufland', 'other']);
  assert.equal(r.projected, 218.55); // 70.5 / 10 days × 31
  assert.equal(monthReport(purchases, 2026, 11, 70, new Date(2026, 11, 3)).projected, null, 'too early in the month to project');
  assert.equal(r.previousSpent, 60);

  const nov = monthReport(purchases, 2026, 10, 70, now);
  assert.equal(nov.elapsed, 30);
  assert.equal(nov.projected, null, 'past months have no projection');
  assert.equal(nov.previousSpent, null);

  assert.deepEqual(reportMonths(purchases, now), [{ year: 2026, month: 11 }, { year: 2026, month: 10 }]);
  assert.deepEqual(reportMonths([], now), []);
});

test('receipt totals: plain amounts only, within limits', async () => {
  const { parseEuro, MAX_EXPENSE } = await import('./budget');
  assert.equal(parseEuro('24,50'), 24.5);
  assert.equal(parseEuro(' 24.5 '), 24.5);
  assert.equal(parseEuro('24 €'), 24);
  assert.equal(parseEuro('7'), 7);
  for (const bad of ['', '0', '0,00', '-5', '12abc', '1.2.3', '12,345', 'abc', String(MAX_EXPENSE + 1), '1e3', 'Infinity']) {
    assert.equal(parseEuro(bad), null, bad);
  }
  assert.equal(parseEuro(String(MAX_EXPENSE)), MAX_EXPENSE);
});

test('damaged saved purchases are left out of the totals', async () => {
  const { validPurchases } = await import('./budget');
  const ok = { id: 'a', date: '2026-12-01T10:00:00.000Z', chain: 'lidl', amount: 20 };
  const kept = validPurchases([ok, { ...ok, id: 'b', amount: 'x' }, { ...ok, id: 'c', chain: 'aldi' }, { ...ok, id: 'd', date: 'soon' }, null, { ...ok, id: 'e', chain: 'other', saved: 1.5 }]);
  assert.deepEqual(kept.map((p) => p.id), ['a', 'e']);
  assert.deepEqual(validPurchases({ not: 'a list' }), []);
});
