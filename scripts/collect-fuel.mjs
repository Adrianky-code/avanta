#!/usr/bin/env node
// Average pump prices in Bulgaria from the European Commission's Weekly Oil Bulletin (prices with
// taxes, published every Monday or Tuesday). Avanta uses them only to estimate what a car trip to a
// second store costs; nothing about the user's car is asked.
//   node scripts/collect-fuel.mjs --out fuel.json
// Writes { date, petrol, diesel, source } in €/litre. Exits with an error, writing nothing, when the
// bulletin can't be read: the feed then keeps its last fuel prices.
import { writeFileSync } from 'node:fs';
import { strFromU8, unzipSync } from 'fflate';

const PAGE = 'https://energy.ec.europa.eu/data-and-analysis/weekly-oil-bulletin_en';
const UA = 'Avanta price feed (https://github.com/Adrianky-code/avanta)';
const out = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : 'fuel.json';

/** Excel's day number (days since 1899-12-30) as YYYY-MM-DD. */
export const excelDate = (n) => new Date(Date.UTC(1899, 11, 30) + n * 86400000).toISOString().slice(0, 10);

/** The Bulgaria row of the bulletin sheet: Euro-super 95 and diesel in € per 1000 litres. */
export function readBulletin(bytes) {
  const files = unzipSync(bytes, { filter: (f) => f.name === 'xl/sharedStrings.xml' || f.name === 'xl/worksheets/sheet1.xml' });
  const text = (x) => x.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  const strings = [...strFromU8(files['xl/sharedStrings.xml']).matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => text(m[1]));
  const rows = [...strFromU8(files['xl/worksheets/sheet1.xml']).matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map((m) => {
    const cells = {};
    for (const c of m[1].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>(?:<f>[\s\S]*?<\/f>)?(?:<v>([\s\S]*?)<\/v>)?[\s\S]*?<\/c>)/g)) {
      const [, col, attrs, v] = c;
      if (v === undefined) continue;
      cells[col] = /t="s"/.test(attrs) ? strings[Number(v)] : v;
    }
    return cells;
  });
  const date = rows.map((r) => Number(r.A)).find((n) => n > 40000 && n < 80000);
  const bg = rows.find((r) => String(r.A).trim() === 'Bulgaria');
  const petrol = Number(bg?.B) / 1000;
  const diesel = Number(bg?.C) / 1000;
  const sane = (x) => Number.isFinite(x) && x > 0.5 && x < 5;
  if (!date || !sane(petrol) || !sane(diesel)) throw new Error('Bulgaria row or date not found in the bulletin');
  return { date: excelDate(date), petrol: Math.round(petrol * 1000) / 1000, diesel: Math.round(diesel * 1000) / 1000 };
}

async function main() {
  const page = await (await fetch(PAGE, { headers: { 'user-agent': UA } })).text();
  const link = page.match(/href="([^"]+prices%20with%20taxes[^"]*\.xlsx)"/i)?.[1];
  if (!link) throw new Error('No "prices with taxes" file on the bulletin page');
  const res = await fetch(new URL(link.replace(/&amp;/g, '&'), PAGE), { headers: { 'user-agent': UA } });
  if (!res.ok) throw new Error(`Bulletin download failed: ${res.status}`);
  const fuel = { ...readBulletin(new Uint8Array(await res.arrayBuffer())), source: 'European Commission, Weekly Oil Bulletin' };
  writeFileSync(out, JSON.stringify(fuel));
  console.log(`Fuel ${fuel.date}: petrol ${fuel.petrol} €/l, diesel ${fuel.diesel} €/l`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
