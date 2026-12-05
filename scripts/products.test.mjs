import assert from 'node:assert/strict';
import { test } from 'node:test';

import { productRows } from './build-price-feed.mjs';

test('product rows: every food product, cheapest first per category, with promo end dates', () => {
  const city = {
    lidl: { 16: new Map([['p3', { name: 'Пилешко филе', price: 6.5, promo: null }]]) },
    billa: { 54: new Map([['t', { name: 'ДОМАТИ', price: 2.49, promo: 1.79 }]]) },
    kaufland: {
      7: new Map([
        ['a', { name: 'Кисело мляко А', price: 1.2, promo: null }],
        ['b', { name: 'Кисело мляко Б', price: 1.09, promo: 0.89 }],
      ]),
    },
  };
  const promoEnd = (chain, o) => (o.pp == null ? null : chain === 'billa' ? { pe: '2026-12-09', pb: 1 } : { pe: '2026-12-07' });
  assert.deepEqual(productRows(city, promoEnd), [
    ['billa', 54, 'ДОМАТИ', 2.49, 1.79, '2026-12-09', 1], // end date from the weekly brochure
    ['kaufland', 7, 'Кисело мляко Б', 1.09, 0.89, '2026-12-07'],
    ['kaufland', 7, 'Кисело мляко А', 1.2, null, null],
    ['lidl', 16, 'Пилешко филе', 6.5, null, null],
  ]);
});

test('offer rows: running or upcoming offers, each once', async () => {
  const { offerRows } = await import('./build-price-feed.mjs');
  const promos = { offers: [
    { chain: 'kaufland', name: 'Престиж Тунквани  бисквити Траяна Макси', price: 1.59, oldPrice: 2.27, from: '2026-11-23', to: '2026-12-20' },
    { chain: 'kaufland', name: 'Престиж Тунквани бисквити Траяна Макси', price: 1.59, oldPrice: 2.27, from: '2026-11-23', to: '2026-12-20' },
    { chain: 'lidl', name: 'Старо', price: 1, from: '2026-11-01', to: '2026-11-30' },
    { chain: 'lidl', name: 'Скоро', price: 2, from: '2026-12-08', to: '2026-12-13' },
  ] };
  assert.deepEqual(offerRows(promos, '2026-12-04'), [
    ['kaufland', 'Престиж Тунквани бисквити Траяна Макси', 1.59, 2.27, '2026-11-23', '2026-12-20'],
    ['lidl', 'Скоро', 2, null, '2026-12-08', '2026-12-13'],
  ]);
});
