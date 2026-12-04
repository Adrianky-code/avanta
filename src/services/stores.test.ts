/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { StoreRow } from '@/types';

import { storesNear } from './stores';

const home = { lat: 42.8742, lon: 25.3171 };
const rows: StoreRow[] = [
  ['w1', 42.8800, 25.3200, 'Лидл', 'ул. Свищовска 68'], // ~0.7 km
  ['n2', 42.8742, 25.3180, 'BILLA BILLA', '', 'BILLA Terra Mall'], // ~0.1 km
  ['n3', 42.9300, 25.3171, 'Kaufland', ''], // ~6 km
  ['n4', 42.8750, 25.3175, 'Магазин Иванови', ''], // not a supported chain
  ['n5', 42.8760, 25.3190, 'МАГАЗИН 113 КАМ', ''],
];

test('stores near: supported chains within the radius, nearest first, worked out on the phone', () => {
  const near = storesNear(rows, home, 2);
  assert.deepEqual(near.map((s) => s.chain), ['billa', 'kam', 'lidl']);
  assert.equal(near[2].address, 'ул. Свищовска 68');
  assert.equal(near[0].name, 'BILLA Terra Mall'); // the shop's own name tells same-chain shops apart
  assert.equal(near[2].name, 'Lidl'); // no name: the chain's
  assert.ok(near[0].distanceKm < 0.2);
  assert.deepEqual(storesNear(rows, home, 10).map((s) => s.chain), ['billa', 'kam', 'lidl', 'kaufland']);
});
