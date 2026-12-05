/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { StoreRow } from '@/types';

import { storesNear, withExtras } from './stores';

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

test('hand-added shops join the list, unless the same chain is already there', () => {
  const at = { lat: 42.8813, lon: 25.3158 };
  const extras = [
    { id: 'x/1', chain: 'billa' as const, name: 'BILLA · Terra Mall', address: 'бул. Могильов 47', town: 'Габрово', lat: 42.8905, lon: 25.3125 },
    { id: 'x/2', chain: 'kam' as const, name: 'KAM', address: 'Mall', town: 'Габрово', lat: 42.88, lon: 25.317 },
    { id: 'x/far', chain: 'kam' as const, name: 'KAM', address: 'far', town: 'София', lat: 42.69, lon: 23.32 },
  ];
  const osmKam = { id: 'n/9', chain: 'kam' as const, name: 'KAM', lat: 42.8801, lon: 25.3171, distanceKm: 0.2 };
  const out = withExtras([osmKam], at, 3, extras);
  assert.deepEqual(out.map((s) => s.id), ['n/9', 'x/1']);
  assert.match(out[1].query ?? '', /BILLA, бул\. Могильов 47, Габрово/);
  assert.ok(out[1].distanceKm > 0.9 && out[1].distanceKm < 1.1);
});
