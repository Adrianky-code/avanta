/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isCity, isIndex } from './feed';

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
