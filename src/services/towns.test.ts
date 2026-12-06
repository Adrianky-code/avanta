/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { FeedIndex } from '@/types';

import { matchCity, nearestCity } from './towns';

const index: FeedIndex = {
  date: '2026-12-05',
  source: 'test',
  chains: {},
  cities: [
    { ekatte: '14218', name: 'Габрово', chains: ['lidl'], lat: 42.8742, lon: 25.3186 },
    { ekatte: '10447', name: 'В.Търново', chains: ['lidl'], lat: 43.0757, lon: 25.6172 },
    { ekatte: '68134', name: 'София', chains: ['lidl'] },
  ],
} as unknown as FeedIndex;

test('the phone’s place name finds the town, in either script and abbreviated', () => {
  assert.equal(matchCity('Sofia', index)?.ekatte, '68134');
  assert.equal(matchCity('Велико Търново', index)?.ekatte, '10447');
  assert.equal(matchCity('Veliko Tarnovo', index)?.ekatte, '10447');
  assert.equal(matchCity('Малко Търново', index), null);
});

test('without a place name, the nearest town with prices', () => {
  assert.equal(nearestCity({ lat: 42.8792, lon: 25.319 }, index)?.ekatte, '14218');
  // Dryanovo is 20 km from Gabrovo: too far to guess
  assert.equal(nearestCity({ lat: 42.98, lon: 25.48 }, index), null);
  assert.equal(nearestCity({ lat: 42.8792, lon: 25.319 }, index, (e) => e !== '14218'), null);
});
