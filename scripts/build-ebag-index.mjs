#!/usr/bin/env node
/**
 * Index of the eBag online supermarket's products, from its public sitemap (one request; the
 * sitemap is listed in robots.txt and product pages are allowed). Only ids and URL names, no
 * prices: the app opens a product's page itself, only for the user's Favourites that the КЗП
 * lists don't cover, and reads the price from the page's schema.org data. eBag prices are
 * online prices (it delivers in a few big cities), shown as a reference, never as a store price.
 *
 * Output: { generatedAt, rows: [id, slug][] }, e.g. [6076, "biskviti-traiana-maksi-tunkvani"]
 * Usage: node scripts/build-ebag-index.mjs <out.json>
 */
import { writeFileSync } from 'node:fs';

const SITEMAP = 'https://ebag.bg/sitemap_products_bg.xml';
const UA = 'Avanta/1.0 (+https://github.com/Adrianky-code/avanta)';

/** [id, slug] for each product URL "https://ebag.bg/<slug>/<id>", each id once. */
export function ebagRows(xml) {
  const seen = new Set();
  const rows = [];
  for (const m of xml.matchAll(/<loc>https:\/\/ebag\.bg\/([a-z0-9-]+)\/(\d+)<\/loc>/g)) {
    const id = Number(m[2]);
    if (seen.has(id)) continue;
    seen.add(id);
    rows.push([id, m[1]]);
  }
  return rows;
}

async function main() {
  const out = process.argv[2] ?? 'ebag.json';
  const res = await fetch(SITEMAP, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${SITEMAP}: HTTP ${res.status}`);
  const xml = await res.text();
  if (!xml.trim()) {
    // Since 6 Dec 2026 eBag answers Avanta's crawler with an empty sitemap (other agents get the full
    // one). We take that as a no and don't disguise the request: the last index is kept instead.
    console.log('eBag served an empty sitemap to Avanta: keeping the last index');
    return;
  }
  const rows = ebagRows(xml);
  if (rows.length < 1000) throw new Error(`only ${rows.length} products: sitemap changed?`);
  writeFileSync(out, JSON.stringify({ generatedAt: new Date().toISOString(), rows }));
  console.log(`Wrote ${rows.length} eBag products to ${out}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
