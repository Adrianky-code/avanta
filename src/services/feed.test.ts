/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { freshnessLabel, isCity, isIndex } from './feed';

test('feed files are checked before use', () => {
  assert.equal(isIndex({ date: '2026-12-05', cities: [] }), true);
  assert.equal(isIndex({ date: '2026-12-05' }), false);
  assert.equal(isIndex('<html>Not found</html>'), false);
  assert.equal(isCity({ date: '2026-12-05', ekatte: '14218', prices: {} }, '14218'), true);
  // another town's file, or one without prices, isn't used
  assert.equal(isCity({ date: '2026-12-05', ekatte: '68134', prices: {} }, '14218'), false);
  assert.equal(isCity({ date: '2026-12-05', ekatte: '14218', prices: [] }, '14218'), false);
  assert.equal(isCity(null, '14218'), false);
});

test('a chain that skipped the newest report is named with its own date', () => {
  const day = (offset: number) => new Date(Date.now() + offset * 864e5).toISOString().slice(0, 10);
  const city = { date: day(-1), chainDates: { billa: day(-2) } };
  const mine = freshnessLabel(city, ['billa', 'lidl']);
  assert.match(mine.text, /BILLA/);
  assert.equal(mine.stale, false);
  // not the user's chain: no note
  assert.doesNotMatch(freshnessLabel(city, ['lidl']).text, /BILLA/);
  // five days old: may be outdated
  assert.equal(freshnessLabel({ date: day(-1), chainDates: { billa: day(-5) } }, ['billa']).stale, true);
  // a damaged date is ignored
  assert.doesNotMatch(freshnessLabel({ date: day(-1), chainDates: { billa: 'x' } }, ['billa']).text, /BILLA/);
});
