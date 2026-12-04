import assert from 'node:assert/strict';
import { test } from 'node:test';

import { nameScore, promoMatcher } from './build-price-feed.mjs';

const promos = {
  offers: [
    { chain: 'kaufland', name: 'Лимони', price: 0.89, from: '2026-12-01', to: '2026-12-07' },
    { chain: 'kaufland', name: 'Верея Прясно мляко 3% 1 л', price: 1.49, from: '2026-12-01', to: '2026-12-07' },
    { chain: 'kaufland', name: 'Олинеза Олио', price: 2.99, from: '2026-11-24', to: '2026-11-30' },
    { chain: 'lidl', name: 'COSTA BRAVA Свинска плешка без кост', price: 2.55, from: '2026-12-01', to: '2026-12-06' },
  ],
  brochures: [{ chain: 'billa', from: '2026-12-03', to: '2026-12-09' }],
};
const match = promoMatcher(promos, '2026-12-03');

test('name similarity ignores units, numbers and case', () => {
  assert.equal(nameScore('ПРЯСНО МЛЯКО ВЕРЕЯ 3% 1Л', 'Верея Прясно мляко 3% 1 л'), 1);
  assert.equal(nameScore('Сирене краве', 'Лимони'), 0);
});

test('a promo matches on chain, promo price and name, and gives its end date', () => {
  assert.deepEqual(match('kaufland', { n: 'Лимони кг', p: 1.99, pp: 0.89 }), { pe: '2026-12-07' });
  assert.deepEqual(match('kaufland', { n: 'Прясно мляко Верея 3%', p: 1.99, pp: 1.49 }), { pe: '2026-12-07' });
  assert.deepEqual(match('lidl', { n: 'Свинска плешка без кост Costa Brava', p: 3.2, pp: 2.55 }), { pe: '2026-12-06' });
});

test('no end date for a different price, an expired promo, another chain or no promo', () => {
  assert.equal(match('kaufland', { n: 'Лимони', p: 1.99, pp: 0.99 }), null);
  assert.equal(match('kaufland', { n: 'Олинеза олио 1 л', p: 3.5, pp: 2.99 }), null);
  assert.equal(match('lidl', { n: 'Лимони', p: 1.99, pp: 0.89 }), null);
  assert.equal(match('kaufland', { n: 'Лимони', p: 0.89 }), null);
});

test('BILLA promos get the brochure end date, marked as approximate', () => {
  assert.deepEqual(match('billa', { n: 'Каквото и да е', p: 2, pp: 1.5 }), { pe: '2026-12-09', pb: 1 });
});
