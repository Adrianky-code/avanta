/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseEbagProduct } from './ebag';

test('eBag page: name and euro price from the schema.org data', () => {
  const html = `<html><script type="application/ld+json">{"@type":"BreadcrumbList"}</script>
    <script type="application/ld+json">{"@context":"https://schema.org/","@type":"Product","name":"Бисквити Траяна Макси Тунквани","offers":{"@type":"Offer","priceCurrency":"EUR","price":"2.29","availability":"https://schema.org/InStock"}}</script></html>`;
  const p = parseEbagProduct(html, 6076, 'https://ebag.bg/x/6076');
  assert.equal(p?.name, 'Бисквити Траяна Макси Тунквани');
  assert.equal(p?.price, 2.29);
  assert.equal(parseEbagProduct(html.replace('InStock', 'OutOfStock'), 1, ''), null);
  assert.equal(parseEbagProduct('<html></html>', 1, ''), null);
});
