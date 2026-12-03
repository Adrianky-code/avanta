/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import feed from '@/data/bundled-feed.json';
import { ITEM_BY_ID } from '@/data/catalog';
import type { CityPrices, Profile } from '@/types';

import { exclusionReason, generateList, weeklyBudget } from './list';
import { recommend } from './optimize';
import { priceAt } from './pricing';

const sofia = (feed as unknown as { bundled: Record<string, CityPrices> }).bundled['68134'];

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
};

test('brief example: €50/week, high protein, no pork, stays in budget', () => {
  const r = generateList(base, sofia, base.chains);
  const ids = r.lines.map((l) => l.item.id);
  assert.ok(ids.includes('chicken_breast'));
  assert.ok(ids.includes('eggs'));
  assert.ok(!ids.some((id) => ITEM_BY_ID[id].tags.includes('pork')), 'no pork items');
  const rec = recommend(r.lines, sofia, base.chains, { dislikes: [], stores: [], travel: 'walk', extraStoreCost: 3 })!;
  assert.ok(rec.best.productTotal <= 50, `total ${rec.best.productTotal}`);
  console.log(
    `\n${rec.best.chains.join('+')} €${rec.best.productTotal} (saves €${rec.savingVsAverage} vs avg)\n${rec.reason}\n` +
      rec.best.lines.map((l) => `  ${l.line.item.en}: ${l.priced?.offer.n} x${l.priced?.packs} = €${l.priced?.cost} @${l.priced?.chain}`).join('\n') +
      `\nsingle stores: ${rec.singleStore.map((p) => `${p.chains[0]} €${p.productTotal} (missing ${p.missing})`).join(', ')}`,
  );
});

test('allergies are strict, vegan removes animal products', () => {
  const p: Profile = { ...base, diet: 'vegan', allergies: ['gluten'] };
  const r = generateList(p, sofia, p.chains);
  for (const l of r.lines) {
    assert.equal(l.item.animal, undefined, l.item.id);
    assert.ok(!l.item.allergens.includes('gluten'), l.item.id);
  }
});

test('appliances: no cooking appliance means no raw chicken or rice', () => {
  const p: Profile = { ...base, appliances: ['fridge'] };
  assert.ok(exclusionReason(ITEM_BY_ID.chicken_breast, p));
  assert.ok(exclusionReason(ITEM_BY_ID.rice, p));
  assert.equal(exclusionReason(ITEM_BY_ID.yogurt, p), null);
});

test('tiny budget trims list and flags if still over', () => {
  const p: Profile = { ...base, budget: { period: 'week', amount: 10 } };
  const r = generateList(p, sofia, p.chains);
  assert.ok(r.dropped.length > 0);
  assert.ok(r.lines.length >= 3);
});

test('daily budget converts to weekly', () => {
  assert.equal(weeklyBudget({ budget: { period: 'day', amount: 20 } }), 140);
});

test('dislikes filter product offers by name', () => {
  const all = priceAt(sofia, 'kaufland', ITEM_BY_ID.yogurt, 1.2)!;
  const firstWord = all.offer.n.split(/\s+/)[0];
  const filtered = priceAt(sofia, 'kaufland', ITEM_BY_ID.yogurt, 1.2, [firstWord]);
  assert.notEqual(filtered?.offer.n, all.offer.n);
});

test('a far second store is not worth it by car', () => {
  const r = generateList(base, sofia, ['lidl', 'kaufland']);
  const far = [
    { id: 'a', chain: 'lidl' as const, name: 'Lidl', lat: 0, lon: 0, distanceKm: 0.5 },
    { id: 'b', chain: 'kaufland' as const, name: 'Kaufland', lat: 0, lon: 0, distanceKm: 40 },
  ];
  const rec = recommend(r.lines, sofia, ['lidl', 'kaufland'], { dislikes: [], stores: far, travel: 'car', extraStoreCost: 3 })!;
  assert.equal(rec.best.chains.length, 1);
});
