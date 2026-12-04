/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import feed from '@/data/bundled-feed.json';
import type { ChainId, CityPrices, ProductRow } from '@/types';

import { addEntry, entryWords, FAVOURITE_BONUS, OFTEN_BOUGHT_BONUS, foodTypeOf, likedItems, matchProducts, priceEntry } from './favourites';

const gabrovo = JSON.parse((feed as unknown as { bundled: Record<string, string> }).bundled['14218']) as CityPrices;
const chains: ChainId[] = ['lidl', 'kaufland', 'billa', 'tmarket', 'fantastico', 'burlex', 'kam'];

// names as the chains report them (and as receipts print them)
const rows: ProductRow[] = [
  ['billa', 7, 'КИСЕЛО МЛЯКО БАЛКАН 3.6% 400Г', 1.02, null, null],
  ['burlex', 7, 'БАЛКАН КИС.МЛЯКО 400Г', 1.09, null, null],
  ['kaufland', 7, 'Кисело мляко Балкан 3,6% 400 г', 1.05, 0.89, '2026-12-07'],
  ['kaufland', 7, 'ВЕРЕЯ КИСЕЛО МЛЯКО 2% 400Г', 0.79, null, null],
  ['lidl', 16, 'ПИЛЕШКО ФИЛЕ ОХЛАДЕНО', 6.5, null, null],
  ['burlex', 72, 'ЧАЙ БАЛКАНСКИ БИЛКИ 40ГР', 1.53, null, null],
];
const names = (r: ProductRow[]) => r.map((x) => x[2]);

test('entry words: lower case, no numbers, units or punctuation, first 5 letters', () => {
  assert.deepEqual(entryWords('БАЛКАН КИС.МЛЯКО 400Г'), ['балка', 'кис', 'мляко']);
  assert.deepEqual(entryWords('500 г'), []);
  assert.deepEqual(entryWords(' % '), []);
});

test('an entry matches a product when every word starts a word of its name, either way round', () => {
  const m = names(matchProducts('кисело мляко балкан', rows, chains));
  assert.ok(m.includes('БАЛКАН КИС.МЛЯКО 400Г'));
  assert.ok(m.includes('КИСЕЛО МЛЯКО БАЛКАН 3.6% 400Г'));
  assert.ok(!m.includes('ВЕРЕЯ КИСЕЛО МЛЯКО 2% 400Г'));
  assert.ok(!m.some((n) => n.startsWith('ЧАЙ')));
  assert.deepEqual(names(matchProducts('пиле', rows, chains)), ['ПИЛЕШКО ФИЛЕ ОХЛАДЕНО']);
  assert.deepEqual(matchProducts('500 г', rows, chains), []);
});

test('matches are limited to the chosen chains, cheapest first (promo price counts)', () => {
  assert.deepEqual(names(matchProducts('кисело мляко балкан', rows, ['billa'])), ['КИСЕЛО МЛЯКО БАЛКАН 3.6% 400Г']);
  const prices = matchProducts('кисело мляко', rows, chains).map((r) => r[4] ?? r[3]);
  assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
});

test('food type from the catalog name, else from the matched products, else unknown', () => {
  assert.equal(foodTypeOf('Кисело мляко Балкан', [])?.id, 'yogurt');
  assert.equal(foodTypeOf('пиле', [])?.id, 'chicken_breast');
  assert.equal(foodTypeOf('bananas', [])?.id, 'bananas');
  assert.equal(foodTypeOf('Шоколад Lacmi', []), null);
  assert.equal(foodTypeOf('Верея', rows.filter((r) => r[2].includes('ВЕРЕЯ')))?.id, 'yogurt');
});

test('prices: exact products per chain, else cheapest of the food type, else none', () => {
  const exact = priceEntry('кисело мляко балкан', rows, gabrovo, chains);
  assert.equal(exact.kind, 'products');
  if (exact.kind === 'products') {
    assert.deepEqual(exact.best.map((r) => r[0]), ['kaufland', 'billa', 'burlex']);
    assert.equal(exact.all.length, 3);
  }
  const type = priceEntry('кисело мляко балкан', null, gabrovo, chains);
  assert.equal(type.kind, 'type');
  if (type.kind === 'type') {
    assert.equal(type.item.id, 'yogurt');
    assert.ok(type.best.length > 0);
  }
  assert.equal(priceEntry('Шоколад Lacmi', rows, gabrovo, chains).kind, 'none');
  assert.equal(priceEntry('Шоколад Lacmi', null, gabrovo, chains).kind, 'none');
  assert.equal(priceEntry('пиле', null, null, chains).kind, 'none');
});

test('adding an entry trims it and skips blanks and duplicates', () => {
  assert.deepEqual(addEntry(['Пиле'], '  пиле '), ['Пиле']);
  assert.deepEqual(addEntry([], '   '), []);
  assert.deepEqual(addEntry(['Пиле'], ' кисело   мляко '), ['Пиле', 'кисело мляко']);
});

test('liked foods for the menu: favourites weigh more than most bought', () => {
  const liked = likedItems({ favourites: ['пиле'], oftenBought: ['пиле', 'банани', 'Шоколад Lacmi'] });
  assert.equal(liked.get('chicken_breast'), FAVOURITE_BONUS);
  assert.equal(liked.get('bananas'), OFTEN_BOUGHT_BONUS);
  assert.equal(liked.size, 2);
});
