import { CATALOG, type CatalogItem } from '@/data/catalog';
import type { ChainId, CityPrices, ProductRow, Profile } from '@/types';

import { bestPerChain, type ChainBest } from './pricing';

const STOP = new Set(['кг', 'гр', 'бр', 'мл', 'литър', 'литра', 'kg', 'gr', 'ml', 'pcs', 'опаковка', 'различни', 'видове', 'вид', 'асорти']);

/** Words for matching: lower case, letters only, no numbers or units, first 5 letters. */
export function entryWords(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-zа-яё0-9]+/i)
    .filter((w) => w.length >= 3 && !/\d/.test(w) && !STOP.has(w))
    .map((w) => w.slice(0, 5));
}

/** "кис" and "кисел" match: receipts and price files abbreviate. */
const wordMatch = (a: string, b: string) => a.startsWith(b) || b.startsWith(a);
const covers = (words: string[], name: string[]) => words.length > 0 && words.every((w) => name.some((n) => wordMatch(w, n)));

export const effective = (r: ProductRow) => r[4] ?? r[3];

/** Each product list's names split into words once, not on every entry and every render. */
const rowWords = new WeakMap<ProductRow[], string[][]>();
function wordsOf(rows: ProductRow[]) {
  let w = rowWords.get(rows);
  if (!w) rowWords.set(rows, (w = rows.map((r) => entryWords(r[2]))));
  return w;
}

/** Products whose name contains every word of the entry, at the chosen chains, cheapest first. */
export function matchProducts(entry: string, rows: ProductRow[], chains: ChainId[], cats?: Set<number>): ProductRow[] {
  const words = entryWords(entry);
  if (!words.length) return [];
  const names = wordsOf(rows);
  const wanted = new Set(chains);
  return rows
    .filter((r, i) => wanted.has(r[0]) && (!cats || cats.has(r[1])) && covers(words, names[i]))
    .sort((a, b) => effective(a) - effective(b));
}

/**
 * Catalog foods an entry names. A food whose whole name is in the entry wins ("домати" is tomatoes,
 * not canned tomatoes; "кисело мляко Балкан" is yogurt); else every food the entry's words point to
 * ("пиле": fillet, legs, whole chicken).
 */
export function typesOf(entry: string): CatalogItem[] {
  const words = entryWords(entry);
  const names = (item: CatalogItem) => [item.bg, item.en].map(entryWords);
  const exact = CATALOG.filter((item) => names(item).some((n) => covers(n, words)));
  return exact.length ? exact : CATALOG.filter((item) => names(item).some((n) => covers(words, n)));
}

/** The catalog food an entry is about: by name, else the most common category of its matches. */
export function foodTypeOf(entry: string, matches: ProductRow[]): CatalogItem | null {
  const named = typesOf(entry)[0];
  if (named) return named;
  const counts = new Map<number, number>();
  for (const r of matches) counts.set(r[1], (counts.get(r[1]) ?? 0) + 1);
  const cat = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  return cat == null ? null : (CATALOG.find((i) => i.cats.includes(cat)) ?? null);
}

/** Without a named food, drop categories with under 5% of the matches ("кафе" isn't biscuits with coffee). */
function dropStrays(matches: ProductRow[]): ProductRow[] {
  const counts = new Map<number, number>();
  for (const r of matches) counts.set(r[1], (counts.get(r[1]) ?? 0) + 1);
  return matches.filter((r) => counts.get(r[1])! >= matches.length * 0.05);
}

export type EntryPrices =
  /**
   * Exact products: the cheapest per chain (cheapest chain first); `all` is the 20 cheapest plus
   * every chain's best, cheapest first; `count` is every match.
   */
  | { kind: 'products'; best: ProductRow[]; all: ProductRow[]; count: number; item: CatalogItem | null }
  /** No product list or no match: the cheapest product of the same food type, per chain. */
  | { kind: 'type'; item: CatalogItem; best: ChainBest[] }
  | { kind: 'none' };

export function priceEntry(entry: string, rows: ProductRow[] | null, city: CityPrices | null, chains: ChainId[]): EntryPrices {
  // when the entry names a food, only that food's categories: "пиле" isn't baby food with chicken
  const types = typesOf(entry);
  const cats = types.length ? new Set(types.flatMap((i) => i.cats)) : undefined;
  let matches = rows ? matchProducts(entry, rows, chains, cats) : [];
  if (!cats) matches = dropStrays(matches);
  if (matches.length) {
    const seen = new Set<ChainId>();
    const best = matches.filter((r) => !seen.has(r[0]) && seen.add(r[0]));
    const top = matches.slice(0, 20);
    const all = [...top, ...best.filter((r) => !top.includes(r))];
    return { kind: 'products', best, all, count: matches.length, item: foodTypeOf(entry, matches) };
  }
  const item = foodTypeOf(entry, []);
  const best = item && city ? bestPerChain(city, chains, item) : [];
  return item && best.length ? { kind: 'type', item, best } : { kind: 'none' };
}

/** Adds a typed entry: trimmed, single spaces, no blanks or case-insensitive duplicates. */
export function addEntry(list: string[], text: string): string[] {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (!clean || list.some((e) => e.toLowerCase() === clean.toLowerCase())) return list;
  return [...list, clean];
}

export const FAVOURITE_BONUS = 3;
export const OFTEN_BOUGHT_BONUS = 1.5;

/** Catalog foods the user likes, with the planner's score bonus per ingredient. */
export function likedItems(p: Pick<Profile, 'favourites' | 'oftenBought'>): Map<string, number> {
  const liked = new Map<string, number>();
  for (const [list, bonus] of [[p.oftenBought, OFTEN_BOUGHT_BONUS], [p.favourites, FAVOURITE_BONUS]] as const) {
    for (const e of list ?? []) {
      for (const item of typesOf(e)) liked.set(item.id, Math.max(liked.get(item.id) ?? 0, bonus));
    }
  }
  return liked;
}
