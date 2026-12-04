import assert from 'node:assert/strict';
import { test } from 'node:test';

import { productRows } from './build-price-feed.mjs';

test('product rows: every food product, cheapest first per category, with promo end dates', () => {
  const city = {
    lidl: { 16: new Map([['p3', { name: 'Пилешко филе', price: 6.5, promo: null }]]) },
    kaufland: {
      7: new Map([
        ['a', { name: 'Кисело мляко А', price: 1.2, promo: null }],
        ['b', { name: 'Кисело мляко Б', price: 1.09, promo: 0.89 }],
      ]),
    },
  };
  const promoEnd = (chain, o) => (o.pp != null ? { pe: '2026-12-07' } : null);
  assert.deepEqual(productRows(city, promoEnd), [
    ['kaufland', 7, 'Кисело мляко Б', 1.09, 0.89, '2026-12-07'],
    ['kaufland', 7, 'Кисело мляко А', 1.2, null, null],
    ['lidl', 16, 'Пилешко филе', 6.5, null, null],
  ]);
});
