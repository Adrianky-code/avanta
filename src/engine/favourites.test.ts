/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import feed from '@/data/bundled-feed.json';
import type { ChainId, CityPrices, EbagIndex, OfferRow, ProductRow } from '@/types';

import { addEntry, entryWords, FAVOURITE_BONUS, OFTEN_BOUGHT_BONUS, foodTypeOf, likedItems, matchProducts, priceEntry, suggest, typesOf, textMatches, offersFor, ebagFor } from './favourites';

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
  ['billa', 64, 'БЕБЕЛАН ПЮРЕ ЗЕЛЕНЧ.СУПА С ПИЛЕ И ОРИЗ', 1.48, null, null],
  ['kam', 17, 'ПРЕСЕН ПИЛЕШКИ БУТ С ЧАСТ ОТ ГЪРБА ЗА КГ', 2.96, null, null],
  ['kaufland', 46, 'KLC Боб в доматен сос 410 г', 0.69, null, null],
  ['burlex', 48, 'ДОМАТИ ЦЕЛИ БЕЛЕНИ НОВА 400ГР', 0.69, null, null],
  ['billa', 54, 'ДОМАТИ ЧЕРВЕНИ', 2.49, 1.79, '2026-12-09'],
  ['billa', 72, 'ШОКОЛАД LACMI 90Г', 1.69, null, null],
];
const names = (r: ProductRow[]) => r.map((x) => x[2]);

test('entry words: no numbers, units or punctuation; one spelling for Latin and Cyrillic', () => {
  assert.deepEqual(entryWords('БАЛКАН КИС.МЛЯКО 400Г'), entryWords('balkan kis mlyako'));
  assert.deepEqual(entryWords('Lacmi'), entryWords('Лакми'));
  assert.deepEqual(entryWords('Vereya'), entryWords('Верея'));
  assert.deepEqual(entryWords('500 г'), []);
  assert.deepEqual(entryWords(' % '), []);
});

test('an entry matches a product when every word starts a word of its name, either way round', () => {
  const m = names(matchProducts('кисело мляко балкан', rows, chains));
  assert.ok(m.includes('БАЛКАН КИС.МЛЯКО 400Г'));
  assert.ok(m.includes('КИСЕЛО МЛЯКО БАЛКАН 3.6% 400Г'));
  assert.ok(!m.includes('ВЕРЕЯ КИСЕЛО МЛЯКО 2% 400Г'));
  assert.ok(!m.some((n) => n.startsWith('ЧАЙ')));
  assert.ok(names(matchProducts('пиле', rows, chains)).includes('ПИЛЕШКО ФИЛЕ ОХЛАДЕНО'));
  assert.deepEqual(matchProducts('500 г', rows, chains), []);
});

test('matches are limited to the chosen chains, cheapest first (promo price counts)', () => {
  assert.deepEqual(names(matchProducts('кисело мляко балкан', rows, ['billa'])), ['КИСЕЛО МЛЯКО БАЛКАН 3.6% 400Г']);
  const prices = matchProducts('кисело мляко', rows, chains).map((r) => r[4] ?? r[3]);
  assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
});

test('a food named in the entry keeps other products out: no baby food for "пиле", no beans for "домати"', () => {
  const only = (entry: string) => {
    const p = priceEntry(entry, rows, gabrovo, chains);
    return p.kind === 'products' ? names(p.all) : [];
  };
  assert.deepEqual(only('пиле'), ['ПРЕСЕН ПИЛЕШКИ БУТ С ЧАСТ ОТ ГЪРБА ЗА КГ', 'ПИЛЕШКО ФИЛЕ ОХЛАДЕНО']);
  assert.deepEqual(only('домати'), ['ДОМАТИ ЧЕРВЕНИ']);
  assert.deepEqual(only('Шоколад Lacmi'), ['ШОКОЛАД LACMI 90Г']);
  const coffee: ProductRow[] = [
    ['billa', 66, '185Г ОБИК. Б-ТИ МАСЛО&ВАН. К КАФЕ ROSHEN', 0.73, null, null],
    ...Array.from({ length: 20 }, (_, i): ProductRow => ['kaufland', 70, `Кафе мляно ${i}`, 3 + i, null, null]),
  ];
  const p = priceEntry('кафе', coffee, gabrovo, chains);
  assert.ok(p.kind === 'products' && p.all.every((r) => r[1] === 70));
  assert.deepEqual(typesOf('пиле').map((i) => i.id), ['chicken_breast', 'chicken_legs', 'whole_chicken']);
  assert.deepEqual(typesOf('домати').map((i) => i.id), ['tomatoes']);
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
  assert.equal(priceEntry('Шоколад Lacmi', null, gabrovo, chains).kind, 'none');
  assert.equal(priceEntry('пиле', null, null, chains).kind, 'none');
});

test('"show all" keeps every store\'s best offer and reports the real number of matches', () => {
  const many: ProductRow[] = [
    ...Array.from({ length: 30 }, (_, i): ProductRow => ['kaufland', 70, `Кафе мляно ${i}`, 2 + i / 100, null, null]),
    ['billa', 70, 'КАФЕ ЕКСТРА', 9.99, null, null],
  ];
  const p = priceEntry('кафе', many, gabrovo, chains);
  assert.ok(p.kind === 'products');
  if (p.kind !== 'products') return;
  assert.deepEqual(p.best.map((r) => r[0]), ['kaufland', 'billa']);
  assert.equal(p.count, 31);
  assert.ok(p.all.some((r) => r[0] === 'billa'));
  assert.ok(p.all.length <= 21);
});

test('typed in Latin letters or with a typo, products are still found', () => {
  assert.ok(names(matchProducts('kiselo mlyako balkan', rows, chains)).includes('БАЛКАН КИС.МЛЯКО 400Г'));
  assert.ok(names(matchProducts('шоколад лакми', rows, chains)).includes('ШОКОЛАД LACMI 90Г'));
  // one wrong letter: only when nothing matches exactly
  const p = priceEntry('кисело мляко балкнн', rows, gabrovo, chains);
  assert.ok(p.kind === 'products' && p.fuzzy && names(p.all).includes('БАЛКАН КИС.МЛЯКО 400Г'));
  // an exact match never pulls in near-misses ("мляко" is not "мляно")
  const coffee: ProductRow[] = [['billa', 70, 'МЛЯНО КАФЕ TIRA', 3.99, null, null], ['billa', 6, 'ПРЯСНО МЛЯКО 3%', 1.5, null, null]];
  const milk = priceEntry('мляко', coffee, gabrovo, chains);
  assert.ok(milk.kind === 'products' && !milk.fuzzy && names(milk.all).every((n) => !n.includes('КАФЕ')));
});

test('a product not in the official lists shows the closest products, saying what was not found', () => {
  const biscuits: ProductRow[] = [
    ['billa', 66, '120ГР ОБИКНОВЕНИ БИСКВИТИ CLEVER', 0.59, null, null],
    ['kaufland', 66, 'Бисквити Детство мое 200 г', 0.89, null, null],
    ['billa', 66, 'БИСКВИТИ ЖИТЕН ДАР PETIT BEURRE', 1.19, null, null],
  ];
  const p = priceEntry('Бисквити Траяна', biscuits, gabrovo, chains);
  assert.equal(p.kind, 'similar');
  if (p.kind !== 'similar') return;
  assert.deepEqual(p.missing, ['Траяна']);
  assert.deepEqual(p.best.map((r) => r[2]), ['120ГР ОБИКНОВЕНИ БИСКВИТИ CLEVER', 'Бисквити Детство мое 200 г']);
  // nothing in common at all: still none
  assert.equal(priceEntry('Траяна', biscuits, gabrovo, chains).kind, 'none');
});

test('suggestions while typing: foods first, then products people can buy here, without sizes', () => {
  const s = suggest('кисел', rows, chains);
  assert.equal(s[0], 'Кисело мляко');
  assert.ok(s.includes('Кисело мляко балкан'));
  assert.ok(s.every((x) => !/\d/.test(x)));
  assert.equal(new Set(s.map((x) => x.toLowerCase())).size, s.length);
  assert.deepEqual(suggest('к', rows, chains), []);
  assert.ok(suggest('верея', rows, chains).some((x) => /верея/i.test(x)));
});

test('adding an entry trims it and skips blanks and duplicates', () => {
  assert.deepEqual(addEntry(['Пиле'], '  пиле '), ['Пиле']);
  assert.deepEqual(addEntry([], '   '), []);
  assert.deepEqual(addEntry(['Пиле'], ' кисело   мляко '), ['кисело мляко', 'Пиле']);
});

test('liked foods for the menu: favourites weigh more than most bought', () => {
  const liked = likedItems({ favourites: ['пиле'], oftenBought: ['пиле', 'банани', 'Шоколад Lacmi'] });
  assert.equal(liked.get('chicken_breast'), FAVOURITE_BONUS);
  assert.equal(liked.get('bananas'), OFTEN_BOUGHT_BONUS);
  assert.equal(liked.get('chicken_legs'), FAVOURITE_BONUS);
  assert.equal(liked.size, 4); // three chicken foods and bananas; chocolate isn't a catalog food
});

test('search bars: Latin or Cyrillic, abbreviations, any order, a forgiven typo', () => {
  assert.ok(textMatches('mlyako kiselo', 'БАЛКАН КИС.МЛЯКО 400Г'));
  assert.ok(textMatches('морков', 'Моркови на кг'));
  assert.ok(textMatches('kafe tira', '500ГР МЛЯНО КАФЕ GOLD TIRA'));
  assert.ok(textMatches('кашкавл', 'Кашкавал краве'));
  assert.ok(!textMatches('кафе', 'Моркови на кг'));
  assert.ok(textMatches('', 'anything'));
  assert.ok(textMatches('3%', 'Прясно мляко 3%'));
});

test('one long word with a typo still matches, but not a different word', () => {
  const rows: ProductRow[] = [['tmarket', 10, 'КАШКАВАЛ КРАВЕ 400Г', 6.5, null, null], ['tmarket', 1, 'Хляб Бял ТРОЯН 650 гр', 1.2, null, null]];
  const r = priceEntry('кашавал', rows, null, ['tmarket']);
  assert.equal(r.kind, 'products');
  assert.equal(r.kind === 'products' && r.fuzzy, true);
  assert.equal(priceEntry('Траяна', rows, null, ['tmarket']).kind, 'none');
});

test('a typo of a full word beats an abbreviation that only looks alike; chat Latin works', () => {
  const rows: ProductRow[] = [['kaufland', 10, 'КАШКАВАЛ КРАВЕ 400Г', 6.5, null, null], ['kaufland', 23, 'БЕБЕЛАН ПЮРЕ КАШ ЯБ. 190Г', 1, null, null], ['kaufland', 1, 'Бял хляб 650 г', 1.1, null, null]];
  const r = priceEntry('кашавал', rows, null, ['kaufland']);
  assert.deepEqual(r.kind === 'products' && r.best.map((x) => x[2]), ['КАШКАВАЛ КРАВЕ 400Г']);
  assert.ok(textMatches('hlqb', 'Бял хляб 650 г'));
  assert.ok(textMatches('6okolad', 'Шоколад млечен'));
  assert.ok(!textMatches('кашкавал', 'Каша овесена'));
});

test('a short brand alone is not "corrected" into another word', () => {
  const rows: ProductRow[] = [['kam', 29, 'Траен варен-пушен колбас', 2.04, null, null]];
  assert.equal(priceEntry('Траяна', rows, null, ['kam']).kind, 'none');
});

test('brochure offers and eBag products for what КЗП does not list', () => {
  const offers: OfferRow[] = [
    ['kaufland', 'Престиж Тунквани бисквити Траяна Макси', 1.59, 2.27, '2026-11-23', '2026-12-20'],
    ['lidl', 'Траяна бисквити', 1.49, null, null, '2026-12-13'],
    ['kaufland', 'Траяна Тунквани бисквити макси различни видове', 1.59, 2.27, '2026-11-23', '2026-12-20'],
    ['kaufland', 'Oreo Бисквити', 1.27, 1.94, null, '2026-12-06'],
  ];
  assert.deepEqual(offersFor('Бисквити Траяна', offers, ['kaufland', 'billa']).map((r) => r[1]), ['Престиж Тунквани бисквити Траяна Макси']);
  assert.equal(offersFor('Траяна', offers, ['kaufland', 'lidl']).length, 2);
  const index: EbagIndex = { generatedAt: '', rows: [[1, 'biskviti-traiana-maksi-tunkvani-s-kakao-220g'], [6076, 'biskviti-traiana-maksi-tunkvani'], [9, 'biskviti-oreo']] };
  assert.deepEqual(ebagFor('Бисквити Траяна', index).map((r) => r[0]), [6076, 1]);
  assert.deepEqual(ebagFor('кашкавал', index), []);
});

test('five-letter word forms, abbreviations with several words, sizes typed', () => {
  assert.ok(textMatches('яйце', 'Яйца М 10 бр'));
  assert.ok(textMatches('вафли', 'Вафла Боровец'));
  assert.ok(!textMatches('масло', 'Маслини Каламата'));
  assert.ok(!textMatches('ориз 1кг', 'Орич'), 'a size does not make a short word "long"');
  const rows: ProductRow[] = [['kaufland', 7, 'БАЛКАН КИС.МЛЯКО 400Г', 1, null, null]];
  const r = priceEntry('кисело мляко', rows, null, ['kaufland']);
  assert.ok(r.kind === 'products' && !r.fuzzy, 'abbreviated names are exact matches');
});

test('ended offers are not shown', () => {
  const offers: OfferRow[] = [
    ['kaufland', 'Траяна бисквити', 1.59, 2.27, null, '2026-12-01'],
    ['lidl', 'Траяна бисквити', 1.49, null, null, '2026-12-13'],
  ];
  assert.deepEqual(offersFor('Траяна', offers, ['kaufland', 'lidl'], '2026-12-06').map((r) => r[0]), ['lidl']);
});

test('a short Latin word in a name is not an abbreviation; words split across products are not a match', () => {
  const rows: ProductRow[] = [
    ['kaufland', 69, 'Шоколад ROSHEN milk bubble 80гр', 1.2, null, null],
    ['kaufland', 69, 'Шоколад MILKA млечен 100г', 1.9, null, null],
    ['kaufland', 7, 'БАЛКАН КИС.МЛЯКО 400Г', 1, null, null],
  ];
  const r = priceEntry('шоколад милка', rows, null, ['kaufland']);
  assert.ok(r.kind === 'products' && r.best.every((x) => /MILKA/.test(x[2])));
  const split: ProductRow[] = [
    ['kaufland', 66, 'Обикновени бисквити 150 г', 0.9, null, null],
    ['kaufland', 11, 'Кашкавал от краве мляко Траяна', 9, null, null],
  ];
  const s = priceEntry('Бисквити Траяна', split, null, ['kaufland']);
  assert.equal(s.kind, 'similar');
});
