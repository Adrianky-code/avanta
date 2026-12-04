#!/usr/bin/env node
/**
 * Collects promotion validity dates from the chains' public offer pages, so the app can say
 * when a promo price ends (the official КЗП data has promo prices but no dates).
 *
 *   Kaufland  /aktualni-predlozheniya/oferti.html   every offer with dateFrom / dateTo
 *   Lidl      the /c/<name>/a<id> offer lists linked from the home page, with store start/end dates
 *   BILLA     /promocii                             one validity range for the weekly brochure
 *
 * Not collected: T MARKET (its robots.txt disallows the offer pages) and Fantastico (the site
 * refuses automated requests). Every URL is checked against the site's robots.txt, requests are
 * spaced out, and nothing is fetched beyond the pages listed here.
 *
 * Output (default ./promos.json):
 *   { generatedAt, offers: [{ chain, name, price, oldPrice?, from, to }], brochures: [{ chain, from, to }] }
 *
 * Usage: node scripts/collect-promos.mjs [--out promos.json]
 */
import { writeFileSync } from 'node:fs';

const UA = 'AvantaBot/0.1 (grocery price comparison; collects promotion dates once a day)';
const DELAY_MS = 3000;
const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true]);
    return acc;
  }, []),
);
const OUT = args.out ?? 'promos.json';

// ---------- polite fetching ----------

const robotsCache = new Map();
let lastRequest = 0;

async function politeGet(url) {
  const wait = lastRequest + DELAY_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastRequest = Date.now();
  const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'bg' } });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.text();
}

/** Disallow rules for "User-agent: *" as regexes. */
async function robotsRules(origin) {
  if (robotsCache.has(origin)) return robotsCache.get(origin);
  let rules = [];
  try {
    const text = await politeGet(`${origin}/robots.txt`);
    let applies = false;
    for (const raw of text.split('\n')) {
      const line = raw.replace(/#.*/, '').trim();
      const [key, ...rest] = line.split(':');
      const value = rest.join(':').trim();
      if (/^user-agent$/i.test(key)) applies = value === '*';
      else if (applies && /^disallow$/i.test(key) && value) {
        const pattern = value.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$');
        rules.push(new RegExp(`^${pattern}`));
      }
    }
  } catch {
    rules = [/^\//]; // no readable robots.txt: stay out
  }
  robotsCache.set(origin, rules);
  return rules;
}

async function allowedGet(url) {
  const u = new URL(url);
  const rules = await robotsRules(u.origin);
  if (rules.some((r) => r.test(u.pathname + u.search))) throw new Error(`robots.txt disallows ${url}`);
  return politeGet(url);
}

// ---------- helpers ----------

const decode = (s) =>
  s.replace(/&quot;/g, '"').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** Unix seconds to a calendar date in Sofia. */
const sofiaDate = (sec) => new Date(sec * 1000).toLocaleDateString('sv-SE', { timeZone: 'Europe/Sofia' });

function* walk(node) {
  if (node && typeof node === 'object') {
    yield node;
    for (const v of Object.values(node)) yield* walk(v);
  }
}

/** JSON values that start at `start` in `text` (an object or array literal). */
function jsonAt(text, start) {
  let depth = 0, inStr = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inStr) { if (c === '\\') i++; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') { if (--depth === 0) return JSON.parse(text.slice(start, i + 1)); }
  }
  throw new Error('unterminated JSON');
}

// ---------- chains ----------

async function kaufland() {
  const html = await allowedGet('https://www.kaufland.bg/aktualni-predlozheniya/oferti.html');
  const out = new Map();
  for (const m of html.matchAll(/window\.SSR\['[^']+'\]\s*=\s*/g)) {
    let data;
    try { data = jsonAt(html, m.index + m[0].length); } catch { continue; }
    for (const o of walk(data)) {
      if (!o.offerId || !o.dateFrom || !o.dateTo || typeof o.price !== 'number' || !o.title) continue;
      const name = [o.title, o.subtitle].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
      const oldPrice = parseFloat(String(o.formattedOldPrice ?? '').replace(',', '.')) || undefined;
      out.set(`${o.offerId}`, { chain: 'kaufland', name, price: o.price, ...(oldPrice && { oldPrice }), from: o.dateFrom, to: o.dateTo });
    }
  }
  return [...out.values()];
}

async function lidl() {
  const home = await allowedGet('https://www.lidl.bg/');
  const lists = [...new Set([...home.matchAll(/href="(?:https:\/\/www\.lidl\.bg)?(\/c\/[a-z0-9-]+\/a1\d+)"/g)].map((m) => m[1]))];
  const out = new Map();
  for (const path of lists) {
    let html;
    try { html = await allowedGet(`https://www.lidl.bg${path}`); } catch (e) { console.warn(`Lidl ${path}: ${e.message}`); continue; }
    for (const m of html.matchAll(/data-grid-data="([^"]+)"/g)) {
      let d;
      try { d = JSON.parse(decode(m[1])); } catch { continue; }
      for (const p of Array.isArray(d) ? d : [d]) {
        if (!p?.fullTitle || !p.storeStartDate || !p.storeEndDate || p.category !== 'Food') continue;
        const price = p.price?.price ?? p.lidlPlus?.[0]?.price?.price;
        if (typeof price !== 'number') continue;
        const oldPrice = p.price?.oldPrice ?? p.price?.discount?.deletedPrice;
        out.set(p.productId ?? p.fullTitle, {
          chain: 'lidl',
          name: p.fullTitle.replace(/\s+/g, ' ').trim(),
          price,
          ...(typeof oldPrice === 'number' && { oldPrice }),
          from: sofiaDate(p.storeStartDate),
          to: sofiaDate(p.storeEndDate),
        });
      }
    }
  }
  return [...out.values()];
}

async function billa() {
  const html = await allowedGet('https://www.billa.bg/promocii');
  const m = html.match(/Валидност:\s*(\d{1,2})\.(\d{1,2})\.\s*-\s*(\d{1,2})\.(\d{1,2})\./);
  if (!m) return [];
  const now = new Date();
  const year = now.getFullYear();
  const iso = (d, mo, y) => `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const [fd, fm, td, tm] = m.slice(1).map(Number);
  // a brochure from late December into January spans two years
  const fromYear = fm === 12 && now.getMonth() === 0 ? year - 1 : year;
  const toYear = tm < fm ? fromYear + 1 : fromYear;
  return [{ chain: 'billa', from: iso(fd, fm, fromYear), to: iso(td, tm, toYear) }];
}

// ---------- main ----------

async function main() {
  const offers = [];
  const brochures = [];
  for (const [name, run, into] of [['Kaufland', kaufland, offers], ['Lidl', lidl, offers], ['BILLA', billa, brochures]]) {
    try {
      const found = await run();
      into.push(...found);
      console.log(`${name}: ${found.length}`);
    } catch (e) {
      console.warn(`${name}: skipped (${e.message})`);
    }
  }
  writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), offers, brochures }));
  console.log(`Wrote ${offers.length} offers and ${brochures.length} brochure ranges to ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
