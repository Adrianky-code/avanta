#!/usr/bin/env node
/**
 * Builds Avanta's price feed from the official KZP open data ("Колко струва").
 *
 * Source: https://kolkostruva.bg/opendata — one ZIP per day with a CSV per retailer.
 * Each row: settlement EKATTE code, store, product name, product code, KZP category,
 * retail price, promo price. Large retailers are required by law to report these daily.
 *
 * Output (default ./feed):
 *   feed/index.json            { date, source, generatedAt, chains, cities: [{ ekatte, name, chains }] }
 *   feed/cities/<ekatte>.json  { date, ekatte, prices: { <chain>: { <category>: Offer[] } } }
 *   feed/products/<ekatte>.json { date, ekatte, rows: [chain, category, name, price, promoPrice|null, promoEnd|null, brochure?][] }
 *                              every food product in the town (for Favourites); not bundled into the app
 *   feed/offers.json           { date, rows: [chain, name, price, oldPrice|null, from, to][] } (with --promos)
 *                              the chains' own nationwide offers, also products КЗП doesn't list
 *
 * Usage:
 *   node scripts/build-price-feed.mjs                 # latest day listed on the site
 *   node scripts/build-price-feed.mjs --date 2026-12-02
 *   node scripts/build-price-feed.mjs --zip ./local.zip --out ./feed
 *   node scripts/build-price-feed.mjs --bundle all   # also write src/data/bundled-feed.json (or a list: --bundle 68134,56784)
 *   node scripts/build-price-feed.mjs --promos promos.json   # add promo end dates (scripts/collect-promos.mjs)
 *   node scripts/build-price-feed.mjs --fuel fuel.json       # add pump prices (scripts/collect-fuel.mjs)
 *
 * With --promos, promo offers get `pe` (last day of the promotion, YYYY-MM-DD) when a promotion
 * from the chain's own offer pages matches: same chain, same promo price, similar name, running on
 * the report date. `pb: 1` marks an end date taken from a weekly brochure range rather than the
 * product itself (BILLA).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { unzipSync, strFromU8 } from 'fflate';

const SITE = 'https://kolkostruva.bg';

/** Chains Avanta supports. `file` matches the CSV filename inside the ZIP. */
const CHAINS = {
  lidl: { name: 'Lidl', file: /^Лидл България/ },
  kaufland: { name: 'Kaufland', file: /^Кауфланд България/ },
  billa: { name: 'BILLA', file: /^Билла/ },
  tmarket: { name: 'T MARKET', file: /^T Market/i },
  fantastico: { name: 'Fantastico', file: /^ФАНТАСТИКО/ },
  burlex: { name: 'Бурлекс (CBA)', file: /^Бурлекс/ },
  kam: { name: 'KAM', file: /^KAM \(/ },
};

/** Food categories only (KZP codes 1–73; 74+ are alcohol, tobacco, household). */
const MAX_FOOD_CATEGORY = 73;
/** Categories sold by weight when the name has no pack size (meat, fish, produce, cheese by weight). */
const PER_KG_CATEGORIES = new Set([8, 10, 13, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 29, 30, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61]);
const OFFERS_PER_CATEGORY = 3;

// ---------- args ----------
const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true]);
    return acc;
  }, []),
);
const OUT = args.out ?? 'feed';

// ---------- CSV ----------
/**
 * One record per line. Retailers' files are not always valid CSV (e.g. Lidl writes unescaped
 * quotes inside names: "Krina;" Бял боб"), so fully quoted lines are split on '","' and
 * other lines get a quote-aware split.
 */
function parseCsv(text) {
  const rows = [];
  for (const raw of text.split('\n')) {
    const line = raw.replace(/\r$/, '');
    if (!line) continue;
    if (line.startsWith('"') && line.endsWith('"') && line.includes('","')) {
      rows.push(line.slice(1, -1).split('","'));
      continue;
    }
    const row = [];
    let field = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) {
        if (c === '"') {
          if (line[i + 1] === '"') { field += '"'; i++; } else q = false;
        } else field += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(field); field = ''; }
      else field += c;
    }
    row.push(field);
    rows.push(row);
  }
  return rows;
}

const num = (s) => {
  const n = parseFloat(String(s).replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

// ---------- pack size ----------
/**
 * Pull the pack size out of a product name. Returns { qty, unit } with unit 'kg' | 'l' | 'pc', or null.
 * Handles "500г", "1 кг", "2х200г", "1,5л", "700мл", "10бр", "M 10бр".
 */
export function parsePack(name, category) {
  const s = name.toLowerCase().replace(/,(?=\d)/g, '.');
  // "Пилешко филе около 2кг", "Кашкавал ~6кг": approximate weight means the shelf price is per kg.
  if (PER_KG_CATEGORIES.has(category) && /около|~|\bок\.|\bприбл/.test(s)) return { qty: 1, unit: 'kg', perKg: true };
  const multi = s.match(/(\d+)\s*[xх×]\s*(\d+(?:\.\d+)?)\s*(кг|kg|гр?|g|мл|ml|л|l)\b/);
  const single = [...s.matchAll(/(\d+(?:\.\d+)?)\s*(кг|kg|гр|г|g|мл|ml|л|l|бр|броя)(?![a-zа-я])/g)];
  let count = 1, value, unitRaw;
  if (multi) { count = +multi[1]; value = +multi[2]; unitRaw = multi[3]; }
  else if (single.length) {
    // prefer the last weight/volume match (first numbers are often fat %, sizes like "М6")
    const m = single.at(-1);
    value = +m[1]; unitRaw = m[2];
  }
  if (value) {
    if (/^(кг|kg)$/.test(unitRaw)) return { qty: count * value, unit: 'kg' };
    if (/^(гр?|g)$/.test(unitRaw)) return { qty: (count * value) / 1000, unit: 'kg' };
    if (/^(л|l)$/.test(unitRaw)) return { qty: count * value, unit: 'l' };
    if (/^(мл|ml)$/.test(unitRaw)) return { qty: (count * value) / 1000, unit: 'l' };
    if (/^(бр|броя)$/.test(unitRaw)) return { qty: count * value, unit: 'pc' };
  }
  // eggs: "М6 броя", "M 10бр" already handled; "L10" style
  const eggs = s.match(/\b[мmlл]\s?(6|10|12|20|30)\b/);
  if ((category === 31 || category === 32) && eggs) return { qty: +eggs[1], unit: 'pc' };
  if (PER_KG_CATEGORIES.has(category) || /\bкг\b|\/кг|, кг|\bkg\b/.test(s)) return { qty: 1, unit: 'kg', perKg: true };
  // No size in the name: fall back to the usual pack for the category, flagged as estimated.
  const usual = USUAL_PACK[category];
  return usual ? { ...usual, estimated: true } : null;
}

/** Typical pack when the retailer leaves the size out of the name (e.g. Lidl "Пресни яйца,М"). */
const USUAL_PACK = {
  1: { qty: 0.6, unit: 'kg' }, 2: { qty: 0.6, unit: 'kg' }, 3: { qty: 0.5, unit: 'kg' }, 4: { qty: 0.5, unit: 'kg' },
  6: { qty: 1, unit: 'l' }, 7: { qty: 0.4, unit: 'kg' }, 9: { qty: 0.4, unit: 'kg' }, 11: { qty: 0.4, unit: 'kg' },
  12: { qty: 0.25, unit: 'kg' }, 14: { qty: 0.4, unit: 'kg' }, 31: { qty: 10, unit: 'pc' }, 32: { qty: 10, unit: 'pc' },
  33: { qty: 1, unit: 'kg' }, 34: { qty: 1, unit: 'kg' }, 35: { qty: 1, unit: 'kg' }, 36: { qty: 0.5, unit: 'kg' },
  37: { qty: 0.5, unit: 'kg' }, 38: { qty: 1, unit: 'kg' }, 39: { qty: 1, unit: 'kg' }, 40: { qty: 1, unit: 'kg' },
  41: { qty: 1, unit: 'kg' }, 42: { qty: 1, unit: 'l' }, 43: { qty: 1, unit: 'l' },
};

// ---------- city names ----------
/** Extract a settlement name from a store label; formats differ per chain. */
function cityFromStore(chain, store) {
  let m;
  if (chain === 'lidl' && (m = store.match(/^\d+\s*-\s*([^/]+)\//))) return m[1].trim();
  if (chain === 'tmarket' && (m = store.match(/(?:гр|с)\.\s*([^,]+),/))) return m[1].trim();
  if (chain === 'kaufland' && (m = store.match(/(?:rp|гр)\.\s*([^,]+),/))) return m[1].trim();
  return null;
}

// ---------- main ----------
/** Report dates listed on the open-data page, newest first. */
async function listedDates() {
  const html = await (await fetch(`${SITE}/opendata`)).text();
  const dates = [...new Set([...html.matchAll(/opendata_files\/(\d{4}-\d{2}-\d{2})\.zip/g)].map((m) => m[1]))].sort().reverse();
  if (!dates.length) throw new Error('No open-data files listed on kolkostruva.bg/opendata');
  return dates;
}

async function download(date) {
  console.log(`Downloading ${date}…`);
  const res = await fetch(`${SITE}/opendata_files/${date}.zip`);
  if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

/** How many earlier reports to search for a chain missing from the newest one. */
const CARRY_DAYS = 3;

/**
 * The newest report, plus earlier ones for chains it lacks (a chain sometimes skips a day).
 * Returns { date, reports: [{ date, bytes }] }, newest first.
 */
async function loadReports() {
  if (args.zip) {
    const date = args.date ?? (String(args.zip).match(/\d{4}-\d{2}-\d{2}/) ?? [])[0];
    if (!date) throw new Error('--zip needs --date YYYY-MM-DD (or a date in the filename)');
    const reports = [{ date, bytes: new Uint8Array(readFileSync(args.zip)) }];
    for (const extra of String(args.older ?? '').split(',').filter(Boolean)) {
      const d = (extra.match(/\d{4}-\d{2}-\d{2}/) ?? [])[0];
      if (d) reports.push({ date: d, bytes: new Uint8Array(readFileSync(extra)) });
    }
    return { date, reports };
  }
  const dates = args.date ? [args.date] : await listedDates();
  const reports = [{ date: dates[0], bytes: await download(dates[0]) }];
  let missing = Object.keys(CHAINS).filter((k) => !zipChains(reports[0].bytes).has(k));
  for (const d of dates.slice(1, 1 + CARRY_DAYS)) {
    if (!missing.length) break;
    console.log(`Not in ${dates[0]}: ${missing.map((k) => CHAINS[k].name).join(', ')}. Looking in ${d}.`);
    const bytes = await download(d);
    const has = zipChains(bytes);
    if (missing.some((k) => has.has(k))) reports.push({ date: d, bytes });
    missing = missing.filter((k) => !has.has(k));
  }
  for (const k of missing) console.log(`${CHAINS[k].name}: not reported in the last ${CARRY_DAYS + 1} reports, left out`);
  return { date: dates[0], reports };
}

const chainOfFile = (name) => Object.keys(CHAINS).find((k) => CHAINS[k].file.test(name.split('/').pop()));

/** Chains with a CSV in a ZIP, read from its file list only. */
function zipChains(bytes) {
  const found = new Set();
  unzipSync(bytes, { filter: (f) => { const c = chainOfFile(f.name); if (c) found.add(c); return false; } });
  return found;
}

const round2 = (n) => Math.round(n * 100) / 100;
const round3 = (n) => Math.round(n * 1000) / 1000;

// ---------- promo end dates ----------

const STOP = new Set(['клас', 'кг', 'гр', 'бр', 'мл', 'литър', 'опаковка', 'различни', 'видове', 'вид', 'избрани', 'асорти']);

/** Name words for matching: lower case, no numbers or units, compared by their first 5 letters. */
export function nameKeys(name) {
  return new Set(
    name.toLowerCase().replace(/[^a-zа-я0-9]+/gi, ' ').split(' ')
      .filter((w) => w.length >= 3 && !/\d/.test(w) && !STOP.has(w))
      .map((w) => w.slice(0, 5)),
  );
}

export function nameScore(a, b) {
  const ka = nameKeys(a), kb = nameKeys(b);
  if (!ka.size || !kb.size) return 0;
  let common = 0;
  for (const k of ka) if (kb.has(k)) common++;
  return common / Math.min(ka.size, kb.size);
}

/** Returns (chain, offer) => { pe, pb? } | null for promo offers on the report date. */
export function promoMatcher(promos, date) {
  const byChain = new Map();
  for (const o of promos.offers ?? []) {
    if (o.from > date || o.to < date) continue;
    const list = byChain.get(o.chain) ?? [];
    list.push({ ...o, keys: nameKeys(o.name) });
    byChain.set(o.chain, list);
  }
  const brochure = new Map((promos.brochures ?? []).filter((b) => b.from <= date && b.to >= date).map((b) => [b.chain, b]));
  return (chain, offer) => {
    if (offer.pp == null) return null;
    let best = null, bestScore = 0.5 - 1e-9;
    for (const p of byChain.get(chain) ?? []) {
      if (Math.abs(p.price - offer.pp) > 0.011) continue;
      const s = nameScore(p.name, offer.n);
      if (s > bestScore || (s === bestScore && best && p.to < best.to)) { best = p; bestScore = s; }
    }
    if (best) return { pe: best.to };
    const b = brochure.get(chain);
    return b ? { pe: b.to, pb: 1 } : null;
  };
}

/**
 * The chains' published offers still running on `date` (or starting later), one per chain, name and
 * price: they are nationwide, so they also cover products the КЗП lists leave out.
 */
export function offerRows(promos, date) {
  const seen = new Set();
  const rows = [];
  for (const o of promos?.offers ?? []) {
    if (!o.to || o.to < date || !(o.price > 0)) continue;
    const key = `${o.chain}|${o.name.toLowerCase().replace(/\s+/g, ' ').trim()}|${o.price}`;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push([o.chain, o.name.replace(/\s+/g, ' ').trim(), o.price, o.oldPrice ?? null, o.from ?? null, o.to]);
  }
  return rows.sort((a, b) => a[0].localeCompare(b[0]) || a[2] - b[2]);
}

/** Every food product of a town, cheapest first within each chain and category. */
export function productRows(cityPrices, promoEnd) {
  const rows = [];
  for (const chain of Object.keys(cityPrices).sort()) {
    const cats = cityPrices[chain];
    for (const cat of Object.keys(cats).map(Number).sort((a, b) => a - b)) {
      const list = [...cats[cat].values()].sort((a, b) => (a.promo ?? a.price) - (b.promo ?? b.price));
      for (const o of list) {
        const end = o.promo != null ? promoEnd(chain, { n: o.name, p: o.price, pp: o.promo }) : null;
        rows.push(end?.pb ? [chain, cat, o.name, o.price, o.promo, end.pe, 1] : [chain, cat, o.name, o.price, o.promo, end?.pe ?? null]);
      }
    }
  }
  return rows;
}

async function main() {
  const { date, reports } = await loadReports();
  const promos = args.promos && existsSync(args.promos) ? JSON.parse(readFileSync(args.promos, 'utf8')) : null;
  // average pump prices, for the cost of a car trip to a second store
  const fuel = args.fuel && existsSync(args.fuel) ? JSON.parse(readFileSync(args.fuel, 'utf8')) : null;
  const promoStats = { promo: 0, dated: 0, brochure: 0 };
  /** The report day of each chain: the newest, or an earlier one for a chain that skipped it. */
  const chainDate = {};
  const files = [];
  for (const report of reports) {
    const got = unzipSync(report.bytes, { filter: (f) => { const c = chainOfFile(f.name); return !!c && !(c in chainDate); } });
    const fresh = new Set();
    for (const [path, data] of Object.entries(got)) {
      const c = chainOfFile(path);
      if (c in chainDate) continue; // two files of one chain (Fantastico) both count for this report
      fresh.add(c);
      files.push([path, data]);
    }
    for (const c of fresh) chainDate[c] = report.date;
  }
  const matchers = {};
  const promoEnd = (chain, offer) => {
    if (!promos) return null;
    matchers[chain] ??= promoMatcher(promos, chainDate[chain] ?? date);
    return matchers[chain](chain, offer);
  };
  const olderChains = Object.fromEntries(Object.entries(chainDate).filter(([, d]) => d !== date));

  /** cities[ekatte] = { name, prices: { chain: { cat: Map<code, offer> } } } */
  const cities = new Map();
  const cityNameVotes = new Map();

  for (const [path, data] of files) {
    const chain = chainOfFile(path);
    const rows = parseCsv(strFromU8(data).replace(/^﻿/, ''));
    let kept = 0;
    for (const r of rows.slice(1)) {
      if (r.length < 6) continue;
      const [ekatte, store, name, code, catRaw, priceRaw, promoRaw] = r;
      const cat = parseInt(catRaw, 10);
      if (!(cat >= 1 && cat <= MAX_FOOD_CATEGORY)) continue;
      const price = num(priceRaw);
      if (!(price > 0)) continue;
      const promo = num(promoRaw);
      const eff = promo > 0 && promo < price ? promo : price;

      const town = cityFromStore(chain, store);
      if (town) {
        const votes = cityNameVotes.get(ekatte) ?? new Map();
        votes.set(town, (votes.get(town) ?? 0) + 1);
        cityNameVotes.set(ekatte, votes);
      }

      let city = cities.get(ekatte);
      if (!city) cities.set(ekatte, (city = { prices: {} }));
      const byCat = ((city.prices[chain] ??= {})[cat] ??= new Map());

      // Chains price almost identically across a city's stores. Keep the cheapest seen per product.
      const prev = byCat.get(code);
      if (prev && prev.eff <= eff) { prev.stores++; continue; }
      const pack = parsePack(name, cat);
      byCat.set(code, {
        name: name.replace(/\s+/g, ' ').trim(),
        price: round2(price),
        promo: eff < price ? round2(eff) : null,
        eff,
        pack,
        stores: (prev?.stores ?? 0) + 1,
      });
      kept++;
    }
    console.log(`${CHAINS[chain].name}: ${kept} rows kept from ${rows.length - 1}${chainDate[chain] !== date ? ` (report of ${chainDate[chain]})` : ''}`);
  }

  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(join(OUT, 'cities'), { recursive: true });
  mkdirSync(join(OUT, 'products'), { recursive: true });

  const index = [];
  const bundleAll = args.bundle === 'all';
  const bundleIds = new Set(bundleAll ? [] : String(args.bundle ?? '').split(',').filter(Boolean));
  const bundle = { cities: {} };

  for (const [ekatte, city] of cities) {
    const prices = {};
    for (const [chain, cats] of Object.entries(city.prices)) {
      prices[chain] = {};
      for (const [cat, offers] of Object.entries(cats)) {
        const list = [...offers.values()]
          .map((o) => ({
            n: o.name,
            p: o.price,
            ...(o.promo != null && { pp: o.promo }),
            ...(o.pack && { q: round3(o.pack.qty), u: o.pack.unit }),
            ...(o.pack?.perKg && { w: 1 }), // sold by weight
            ...(o.pack?.estimated && { e: 1 }), // pack size guessed from category
          }))
          // rank by unit price when known, else by shelf price
          .sort((a, b) => unitPrice(a) - unitPrice(b))
          .slice(0, OFFERS_PER_CATEGORY)
          .map((o) => {
            const end = promoEnd(chain, o);
            if (o.pp != null) {
              promoStats.promo++;
              if (end?.pb) promoStats.brochure++;
              else if (end) promoStats.dated++;
            }
            return end ? { ...o, ...end } : o;
          });
        prices[chain][cat] = list;
      }
    }
    const votes = cityNameVotes.get(ekatte);
    const name = votes ? [...votes.entries()].sort((a, b) => b[1] - a[1])[0][0] : null;
    const older = Object.fromEntries(Object.keys(prices).filter((c) => olderChains[c]).map((c) => [c, olderChains[c]]));
    // chainDates: chains whose prices come from an earlier report than `date`
    const doc = { date, ekatte, prices, ...(Object.keys(older).length && { chainDates: older }), ...(fuel && { fuel }) };
    writeFileSync(join(OUT, 'cities', `${ekatte}.json`), JSON.stringify(doc));
    writeFileSync(join(OUT, 'products', `${ekatte}.json`), JSON.stringify({ date, ekatte, rows: productRows(city.prices, promoEnd) }));
    index.push({ ekatte, name, chains: Object.keys(prices) });
    // each city as a JSON string: the app parses only the one it opens, so startup stays fast
    if (bundleAll || bundleIds.has(ekatte)) bundle.cities[ekatte] = JSON.stringify(doc);
  }

  index.sort((a, b) => (b.chains.length - a.chains.length) || String(a.name).localeCompare(String(b.name), 'bg'));
  const indexDoc = {
    date,
    source: 'КЗП — Колко струва (kolkostruva.bg/opendata)',
    generatedAt: new Date().toISOString(),
    chains: Object.fromEntries(Object.entries(CHAINS).map(([k, v]) => [k, v.name])),
    ...(Object.keys(olderChains).length && { chainDates: olderChains }),
    ...(fuel && { fuel }),
    cities: index,
  };
  writeFileSync(join(OUT, 'index.json'), JSON.stringify(indexDoc));
  if (fuel) writeFileSync(join(OUT, 'fuel.json'), JSON.stringify(fuel));
  if (promos) writeFileSync(join(OUT, 'offers.json'), JSON.stringify({ date, rows: offerRows(promos, date) }));
  console.log(`Wrote ${index.length} cities for ${date} to ${OUT}/`);
  if (promos) console.log(`Promo end dates: ${promoStats.dated} exact, ${promoStats.brochure} from a brochure range, of ${promoStats.promo} promo offers`);

  if (bundleAll || bundleIds.size) {
    const out = { ...indexDoc, cities: index.filter((c) => c.name), bundled: bundle.cities };
    writeFileSync('src/data/bundled-feed.json', JSON.stringify(out));
    console.log(`Wrote bundled snapshot for ${Object.keys(bundle.cities).length} cities to src/data/bundled-feed.json`);
  }
}

function unitPrice(o) {
  const price = o.pp ?? o.p;
  return o.q ? price / o.q : price * 1000; // unknown size sorts last
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
