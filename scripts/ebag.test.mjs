import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ebagRows } from './build-ebag-index.mjs';

test('eBag index: id and URL name of each product, once', () => {
  const xml = `<urlset><url><loc>https://ebag.bg/biskviti-traiana-maksi-tunkvani/6076</loc></url>
    <url><loc>https://ebag.bg/biskviti-traiana-maksi-tunkvani/6076</loc></url>
    <url><loc>https://ebag.bg/categories/biskviti/2924</loc></url>
    <url><loc>https://ebag.bg/en/biscuits/6077</loc></url></urlset>`;
  assert.deepEqual(ebagRows(xml), [[6076, 'biskviti-traiana-maksi-tunkvani']]);
});
