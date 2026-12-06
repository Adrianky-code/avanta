import assert from 'node:assert/strict';
import { test } from 'node:test';

import { placesFromGeojsonSeq, sameTown, withCentres } from './add-town-centres.mjs';

test('town names match the map, abbreviations included', () => {
  assert.ok(sameTown('Габрово', 'Габрово'));
  assert.ok(sameTown('В.Търново', 'Велико Търново'));
  assert.ok(sameTown('Г. Оряховица', 'Горна Оряховица'));
  assert.ok(!sameTown('В.Търново', 'Малко Търново'));
  assert.ok(!sameTown('Габрово', 'Габровница'));
});

test('a town beats a village of the same name', () => {
  const RS = '\x1e';
  const seq = [
    { type: 'Feature', geometry: { type: 'Point', coordinates: [23.1, 43.1] }, properties: { name: 'Ново село', place: 'village', population: '300' } },
    { type: 'Feature', geometry: { type: 'Point', coordinates: [25.31901, 42.87412] }, properties: { name: 'Габрово', place: 'city', population: '50000' } },
    { type: 'Feature', geometry: { type: 'Point', coordinates: [25.0, 42.0] }, properties: { name: 'Габрово', place: 'village' } },
    { type: 'Feature', geometry: { type: 'Point', coordinates: [25.62, 43.08] }, properties: { name: 'Велико Търново', place: 'city' } },
  ].map((f) => RS + JSON.stringify(f)).join('\n');
  const cities = withCentres([{ ekatte: '14218', name: 'Габрово', chains: [] }, { ekatte: '10447', name: 'В.Търново', chains: [] }, { ekatte: '1', name: null, chains: [] }, { ekatte: '2', name: 'Никъде', chains: [] }], placesFromGeojsonSeq(seq));
  assert.deepEqual([cities[0].lat, cities[0].lon], [42.8741, 25.319]);
  assert.equal(cities[1].lat, 43.08);
  assert.equal(cities[2].lat, undefined);
  assert.equal(cities[3].lat, undefined);
});
