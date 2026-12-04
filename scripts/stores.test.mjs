import assert from 'node:assert/strict';
import { test } from 'node:test';

import { storesFromGeojsonSeq } from './build-stores.mjs';

const RS = '\x1e';
const seq = [
  { type: 'Feature', id: 'n1', geometry: { type: 'Point', coordinates: [25.3171, 42.8742] }, properties: { shop: 'supermarket', brand: 'BILLA', name: 'BILLA', 'addr:street': 'бул. Могильов', 'addr:housenumber': '47' } },
  // a supermarket drawn as a building outline: its centre is used
  { type: 'Feature', id: 'w2', geometry: { type: 'Polygon', coordinates: [[[25.30, 42.86], [25.32, 42.86], [25.32, 42.88], [25.30, 42.88], [25.30, 42.86]]] }, properties: { shop: 'supermarket', name: 'Лидл' } },
  { type: 'Feature', id: 'n3', geometry: { type: 'Point', coordinates: [25.31, 42.87] }, properties: { shop: 'convenience', name: 'Магазин Иванови' } },
  // the same BILLA mapped again as its building, 20 m away: one store, address kept
  { type: 'Feature', id: 'a6', geometry: { type: 'Polygon', coordinates: [[[25.3172, 42.8743], [25.3174, 42.8743], [25.3174, 42.8745], [25.3172, 42.8743]]] }, properties: { shop: 'supermarket', name: 'Билла' } },
  // corner shops called "Минимаркет" aren't T MARKET
  { type: 'Feature', id: 'n8', geometry: { type: 'Point', coordinates: [25.312, 42.871] }, properties: { shop: 'convenience', name: 'Минимаркет Роси' } },
  { type: 'Feature', id: 'n9', geometry: { type: 'Point', coordinates: [25.314, 42.872] }, properties: { shop: 'supermarket', name: 'T Market' } },
  // a second BILLA across town stays
  { type: 'Feature', id: 'n7', geometry: { type: 'Point', coordinates: [25.33, 42.89] }, properties: { shop: 'supermarket', brand: 'BILLA', name: 'BILLA' } },
  { type: 'Feature', id: 'n4', geometry: { type: 'Point', coordinates: [25.33, 42.88] }, properties: { shop: 'supermarket', name: 'KAM' } },
].map((f) => RS + JSON.stringify(f)).join('\n');

test('store list: supported chains only, with a point for shops drawn as areas', () => {
  assert.deepEqual(storesFromGeojsonSeq(seq), [
    ['n1', 42.8742, 25.3171, 'BILLA BILLA', 'бул. Могильов 47', 'BILLA'],
    ['w2', 42.87, 25.31, 'Лидл', '', 'Лидл'],
    ['n9', 42.872, 25.314, 'T Market', '', 'T Market'],
    ['n7', 42.89, 25.33, 'BILLA BILLA', '', 'BILLA'],
    ['n4', 42.88, 25.33, 'KAM', '', 'KAM'],
  ]);
});
