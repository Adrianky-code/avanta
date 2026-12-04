#!/usr/bin/env node
/**
 * Builds Avanta's store list from an OpenStreetMap extract, so the phone never has to query
 * the (overloaded) public Overpass servers and never sends its location anywhere.
 *
 *   osmium tags-filter bulgaria-latest.osm.pbf nwr/shop=supermarket,convenience -o shops.osm.pbf
 *   osmium export shops.osm.pbf -f geojsonseq --geometry-types=point,polygon --add-unique-id=type_id -o shops.geojsonseq
 *   (polygons only: otherwise a shop drawn as an outline comes out twice, as a line and as an area)
 *   node scripts/build-stores.mjs shops.geojsonseq feed/stores.json
 *
 * Output: { generatedAt, source, stores: [id, lat, lon, text, address, name][] }
 * `text` is the shop's brand / name / operator; the app decides the chain with the same
 * matchers it uses everywhere (src/data/catalog.ts). The filter here is only a loose pre-cut.
 */
import { readFileSync, writeFileSync } from 'node:fs';

/** Same patterns as CHAINS in src/data/catalog.ts (the app applies those again when it loads the list). */
const CHAIN_KEYS = {
  lidl: /lidl|лидл/i,
  kaufland: /kaufland|кауфланд/i,
  billa: /billa|билла/i,
  tmarket: /t[\s-]?market|т[\s-]?маркет/i, // not every "Минимаркет"
  fantastico: /fantastico|фантастико/i,
  burlex: /бурлекс|burle[kx]s?/i,
  kam: /(^|[^a-zа-я])(kam|кам)([^a-zа-я]|$)/i,
};
const chainKey = (label) => Object.keys(CHAIN_KEYS).find((k) => CHAIN_KEYS[k].test(label)) ?? null;

function centre(geometry) {
  const avg = (pts) => {
    const ring = pts.length > 1 && pts[0][0] === pts.at(-1)[0] && pts[0][1] === pts.at(-1)[1] ? pts.slice(0, -1) : pts;
    return [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
  };
  switch (geometry?.type) {
    case 'Point': return geometry.coordinates;
    case 'LineString': return avg(geometry.coordinates);
    case 'Polygon': return avg(geometry.coordinates[0]);
    case 'MultiPolygon': return avg(geometry.coordinates[0][0]);
    default: return null;
  }
}

const r5 = (x) => Math.round(x * 1e5) / 1e5;

/** Rough distance in metres between two rows' positions (fine at shop scale). */
const nearM = (a, b) => Math.hypot((a[1] - b[1]) * 111_320, (a[2] - b[2]) * 111_320 * Math.cos((a[1] * Math.PI) / 180));

/** Supported-chain shops from osmium's GeoJSON text sequence (one feature per line, RS-prefixed). */
export function storesFromGeojsonSeq(text) {
  const out = [];
  for (const line of text.split('\n')) {
    const json = line.replace(/^\x1e/, '').trim();
    if (!json) continue;
    const f = JSON.parse(json);
    const p = f.properties ?? {};
    const label = [p.brand, p['brand:en'], p.name, p['name:en'], p.operator].filter(Boolean).join(' ');
    const chain = chainKey(label);
    if (!chain) continue;
    const c = centre(f.geometry);
    if (!c) continue;
    const address = [p['addr:street'], p['addr:housenumber']].filter(Boolean).join(' ');
    const row = [String(f.id ?? ''), r5(c[1]), r5(c[0]), label, address, p.name ?? ''];
    // the same shop is often mapped twice, as a point and as its building, with different tags:
    // the same chain within 60 m is one shop
    const dup = out.find((o) => chainKey(o[3]) === chain && nearM(o, row) < 60);
    if (dup) { if (!dup[4] && address) dup[4] = address; continue; }
    out.push(row);
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [input, output] = process.argv.slice(2);
  const stores = storesFromGeojsonSeq(readFileSync(input, 'utf8'));
  writeFileSync(output, JSON.stringify({ generatedAt: new Date().toISOString(), source: '© OpenStreetMap contributors (ODbL)', stores }));
  console.log(`Wrote ${stores.length} stores to ${output}`);
}
