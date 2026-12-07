import assert from 'node:assert/strict';
import test from 'node:test';

import { extraTripCost } from '@/engine/optimize';
import { FUEL_FALLBACK, carCostPerKm, roundTripCost, transitFare, TYPICAL_FARE } from './travel';

const lidl = { id: 'a', chain: 'lidl' as const, name: 'Lidl', lat: 0, lon: 0, distanceKm: 3 };

test('transit costs two tickets at the town fare, whatever the distance', () => {
  assert.equal(roundTripCost('transit', 1, { cityName: 'Пловдив' }), 1);
  assert.equal(roundTripCost('transit', 9, { cityName: 'Варна' }), 2);
  assert.equal(transitFare('Габрово'), TYPICAL_FARE, 'towns without a confirmed fare get the typical one');
  assert.equal(extraTripCost('lidl', [], 'transit', 3, { cityName: 'София' }), 4.6, 'counted even before stores are known');
});

test('a car trip costs the fuel there and back, from the week’s pump prices', () => {
  const fuel = { date: '2026-12-07', petrol: 1.5, diesel: 1.7 };
  // (1.5 + 1.7) / 2 €/l × 7 l/100 km = 0.112 €/km; 3 km straight line × 1.3 by road × 2 ways
  assert.equal(Math.round(roundTripCost('car', 3, { fuel }) * 1000) / 1000, Math.round(0.112 * 3 * 1.3 * 2 * 1000) / 1000);
  assert.ok(roundTripCost('car', 3, { fuel: { ...fuel, petrol: 3, diesel: 3.4 } }) > roundTripCost('car', 3, { fuel }), 'dearer fuel, dearer trip');
  assert.equal(carCostPerKm({ date: 'x', petrol: NaN, diesel: 0 }), carCostPerKm(FUEL_FALLBACK), 'broken prices fall back');
  assert.equal(extraTripCost('lidl', [lidl], 'car', 3, { fuel }), 3 + roundTripCost('car', 3, { fuel }));
  assert.equal(extraTripCost('kaufland', [lidl], 'car', 3, { fuel }), 3, 'no known shop: only the user’s own value');
});

test('walking adds only the user’s own value of a trip', () => {
  assert.equal(extraTripCost('lidl', [lidl], 'walk', 3), 3);
});
