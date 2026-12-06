import { CATALOG, type CatalogItem } from '@/data/catalog';
import type { ChainId, CityPrices, EbagIndex, OfferRow, ProductRow, Profile } from '@/types';

import { tidyName } from './names';
import { bestPerChain, type ChainBest } from './pricing';

const STOP = new Set(['кг', 'гр', 'бр', 'мл', 'литър', 'литра', 'kg', 'gr', 'ml', 'pcs', 'опаковка', 'различни', 'видове', 'вид', 'асорти']);

const CYR: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm',
  н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh',
  щ: 'sht', ъ: 'a', ь: 'i', ю: 'iu', я: 'ia', ё: 'io',
};

/** One spelling for a word typed in Cyrillic or Latin: "Лакми" and "Lacmi" are both "lakmi". */
function skeleton(word: string): string {
  return [...word]
    .map((c) => CYR[c] ?? c)
    .join('')
    .replace(/kh/g, 'h')
    .replace(/ph/g, 'f')
    .replace(/tz/g, 'ts')
    .replace(/c(?!h)/g, 'k')
    .replace(/q/g, 'ia') // chat Latin: "hlqb" is хляб
    .replace(/w/g, 'v')
    .replace(/x/g, 'ks')
    .replace(/y/g, 'i')
    // я and е alternate in Bulgarian ("мляко"/"млека", "хляб"/"хлебче"): one spelling for both
    .replace(/ia/g, 'e');
}

/**
 * The words of an entry or product name that count for matching, with their original spelling.
 * In a product name, a short Latin word ("milk", "BIO") is a brand or an English word, never an
 * abbreviation of a Bulgarian one like "КИС": it is marked so "Милка" doesn't find "ROSHEN milk".
 */
function tokens(text: string, name = false): { raw: string; key: string }[] {
  return text
    // chat Latin writes ш as 6 and ч as 4 ("6okolad", "4ai")
    .replace(/(?<=[a-z])6|6(?=[a-z])/gi, 'sh')
    .replace(/(?<=[a-z])4|4(?=[a-z])/gi, 'ch')
    .split(/[^a-zA-Zа-яА-ЯёЁ0-9]+/)
    .filter((w) => w.length >= 3 && !/\d/.test(w) && !STOP.has(w.toLowerCase()))
    .map((raw) => ({ raw, key: skeleton(raw.toLowerCase()) + (name && raw.length <= 4 && /^[a-z]+$/i.test(raw) ? '~' : '') }));
}

/** Words of a product or offer name (see `tokens`). */
const nameWords = (text: string): string[] => tokens(text, true).map((t) => t.key);

/** Words for matching: no numbers or units, one spelling for both scripts. */
export const entryWords = (text: string): string[] => tokens(text).map((t) => t.key);

/** `short` is the start of `long`, or both are forms of one word ("кисело"/"кисели", "пилешко"/"пилешки"). */
function startsOrStem(short: string, long: string) {
  if (long.startsWith(short)) return true;
  // a marked short Latin word only matches as typed (or typed in part)
  if (long.endsWith('~') || short.endsWith('~')) return false;
  let i = 0;
  while (i < short.length && short[i] === long[i]) i++;
  // five-letter words of the same length may differ in the last letter ("яйце"/"яйца", "вафла"/"вафли");
  // not "масло"/"маслини" or "Траен"/"Траяна"
  const min = Math.min(short.length, long.length);
  if (min === 5) return short.length === long.length && i >= 4;
  if (min < 6) return false;
  // only the ending differs: at most the last two letters of the shorter word
  return i >= Math.max(5, Math.min(short.length, long.length) - 2);
}

/**
 * A typed word against a word of a name. The typed word may be shorter ("кисел" finds "кисело");
 * the name's word may be shorter only when it is an abbreviation ("КИС.МЛЯКО"), so "кашкавал"
 * never finds "каша".
 */
const wordMatch = (typed: string, inName: string) => startsOrStem(typed, inName) || (inName.length <= 4 && typed.startsWith(inName));

/** At most one letter different (a typo) after the first three, which people rarely get wrong. */
function oneOff(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (i < 3) return false;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}
/** A typo (one letter, after the first three), also of a word typed in part. */
const typoOf = (a: string, b: string) => !b.endsWith('~') && a.length >= 4 && b.length >= 4 && (oneOff(a, b) || (b.length > a.length && oneOff(a, b.slice(0, a.length))));
const nearMatch = (a: string, b: string) => wordMatch(a, b) || typoOf(a, b);
/** For one word alone, abbreviations are too short to judge a typo against ("кашавал" isn't "КАШ"). */
const nearFull = (a: string, b: string) => startsOrStem(a, b) || typoOf(a, b);

const covers = (words: string[], name: string[], match = wordMatch) => words.length > 0 && words.every((w) => name.some((n) => match(w, n)));

export const effective = (r: ProductRow) => r[4] ?? r[3];

/** One word of 7+ letters ("кашавал"): a typo in it is safe to forgive. Sizes and numbers don't count. */
function isLongWord(text: string) {
  const toks = tokens(text);
  return toks.length === 1 && toks[0].raw.length >= 7;
}

/** Today as YYYY-MM-DD, local time. */
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Each product list's names split into words once, not on every entry and every render. */
const rowWords = new WeakMap<ProductRow[], string[][]>();
function wordsOf(rows: ProductRow[]) {
  let w = rowWords.get(rows);
  if (!w) rowWords.set(rows, (w = rows.map((r) => nameWords(r[2]))));
  return w;
}

/**
 * Products whose name contains every word of the entry, at the chosen chains, cheapest first.
 * `typos`: also accept words one letter off (used only when nothing matches exactly).
 */
export function matchProducts(entry: string, rows: ProductRow[], chains: ChainId[], cats?: Set<number>, typos = false, fullWords = false): ProductRow[] {
  const words = entryWords(entry);
  if (!words.length) return [];
  const names = wordsOf(rows);
  const wanted = new Set(chains);
  // a typo is forgiven next to a word that matches as typed ("кисело мляко балкнн", not "Траяна" → "Троя"),
  // or in one long word ("кашавал")
  const longWord = isLongWord(entry);
  const match = typos ? (longWord ? nearFull : nearMatch) : fullWords ? startsOrStem : wordMatch;
  const anchored = (name: string[]) => !typos || longWord || words.some((w) => name.some((n) => startsOrStem(w, n)));
  return rows
    .filter((r, i) => wanted.has(r[0]) && (!cats || cats.has(r[1])) && covers(words, names[i], match) && anchored(names[i]))
    .sort((a, b) => effective(a) - effective(b));
}

/**
 * For an entry of several words with no full match ("Бисквити Траяна" when Траяна isn't reported):
 * the products that share the most words with it, and the typed words nothing matched.
 */
function closestProducts(entry: string, rows: ProductRow[], chains: ChainId[]): { matches: ProductRow[]; missing: string[] } {
  const toks = tokens(entry);
  if (toks.length < 2) return { matches: [], missing: [] };
  const names = wordsOf(rows);
  const wanted = new Set(chains);
  const hits = toks.map(() => false);
  let most = 0;
  const scored: { r: ProductRow; n: number }[] = [];
  rows.forEach((r, i) => {
    if (!wanted.has(r[0])) return;
    let n = 0;
    toks.forEach((t, j) => {
      if (t.key.length >= 4 && names[i].some((w) => wordMatch(t.key, w))) { n++; hits[j] = true; }
    });
    if (n) { scored.push({ r, n }); most = Math.max(most, n); }
  });
  const matches = scored.filter((x) => x.n === most).map((x) => x.r).sort((a, b) => effective(a) - effective(b));
  return { matches, missing: toks.filter((_, j) => !hits[j]).map((t) => t.raw) };
}

const bestAndAll = (matches: ProductRow[]) => {
  const seen = new Set<ChainId>();
  const best = matches.filter((r) => !seen.has(r[0]) && seen.add(r[0]));
  const top = matches.slice(0, 20);
  return { best, all: [...top, ...best.filter((r) => !top.includes(r))], count: matches.length };
};

const listWords = new WeakMap<object, string[][]>();
/** Words of each name in a list, worked out once per list. */
function wordsOfList<T>(list: T[], name: (x: T) => string, split: (text: string) => string[] = entryWords): string[][] {
  let w = listWords.get(list);
  if (!w) { w = list.map((x) => split(name(x))); listWords.set(list, w); }
  return w;
}

/**
 * Chain offers (brochures, nationwide) with every word of the entry, at the user's chains, cheapest first.
 * Offers that have ended are left out, even from an old saved copy.
 */
export function offersFor(entry: string, rows: OfferRow[] | null, chains: ChainId[], on = today()): OfferRow[] {
  const words = entryWords(entry);
  if (!rows || !words.length) return [];
  const names = wordsOfList(rows, (r) => r[1], nameWords);
  const wanted = new Set(chains);
  const seen = new Set<string>();
  return rows
    .filter((r, i) => wanted.has(r[0]) && (!r[5] || r[5] >= on) && covers(words, names[i]))
    .sort((a, b) => a[2] - b[2])
    // one chain often lists the same offer under two names
    .filter((r) => { const k = `${r[0]}|${r[2]}|${r[5]}`; return !seen.has(k) && seen.add(k); });
}

/** eBag products with every word of the entry, closest names (fewest other words) first. */
export function ebagFor(entry: string, index: EbagIndex | null, limit = 3): EbagIndex['rows'] {
  const words = entryWords(entry);
  if (!index || !words.length) return [];
  const names = wordsOfList(index.rows, (r) => r[1]);
  return index.rows
    .map((r, i) => ({ r, n: names[i] }))
    .filter((x) => covers(words, x.n))
    .sort((a, b) => a.n.length - b.n.length)
    .slice(0, limit)
    .map((x) => x.r);
}

/**
 * The search bars' matcher: every typed word starts a word of `name` (either may be abbreviated),
 * in Latin or Cyrillic; one typo per word is forgiven when the query has another word typed right,
 * or is one long word (7+ letters). An empty query matches everything.
 */
export function textMatches(query: string, name: string): boolean {
  const words = entryWords(query);
  if (!words.length) return !query.trim() || name.toLowerCase().includes(query.trim().toLowerCase());
  const names = nameWords(name);
  if (covers(words, names)) return true;
  const longWord = isLongWord(query);
  return (longWord || words.some((w) => names.some((n) => startsOrStem(w, n)))) && covers(words, names, longWord ? nearFull : nearMatch);
}

/** Short names to offer while the user types: catalog foods first, then products sold here, without sizes. */
export function suggest(text: string, rows: ProductRow[] | null, chains: ChainId[], limit = 6): string[] {
  const words = entryWords(text);
  if (!words.length) return [];
  const cyrillic = /[а-я]/i.test(text);
  const out = new Map<string, { label: string; score: number }>();
  const add = (label: string, score: number) => {
    const k = label.toLowerCase();
    const prev = out.get(k);
    if (prev) prev.score += score; else out.set(k, { label, score });
  };
  for (const item of CATALOG) {
    const name = cyrillic ? item.bg : item.en;
    // catalog names are whole words: "milka" isn't "Milk"
    if (covers(words, entryWords(name), startsOrStem)) add(name, 1000);
  }
  if (rows) {
    const names = wordsOf(rows);
    const wanted = new Set(chains);
    rows.forEach((r, i) => {
      // one word alone suggests whole words only: "кашавал" shouldn't offer baby food labelled "каш."
      if (!wanted.has(r[0]) || !covers(words, names[i], words.length > 1 ? wordMatch : startsOrStem)) return;
      const label = tidyName(r[2])
        .replace(/,?\s*(№\s*)?\d[\d.,]*\s*(%|кг|г|мл|л|бр\.?)?/gi, ' ')
        .replace(/№|\/|#/g, ' ')
        .replace(/([а-я])([A-Z])/g, '$1 $2')
        .replace(/\s+/g, ' ')
        .trim();
      if (label.length >= 3) add(label, 1);
    });
  }
  return [...out.values()].sort((a, b) => b.score - a.score || a.label.length - b.label.length).slice(0, limit).map((x) => x.label);
}

/**
 * Catalog foods an entry names. A food whose whole name is in the entry wins ("домати" is tomatoes,
 * not canned tomatoes; "кисело мляко Балкан" is yogurt); else every food the entry's words point to
 * ("пиле": fillet, legs, whole chicken).
 */
export function typesOf(entry: string): CatalogItem[] {
  const words = entryWords(entry);
  const names = (item: CatalogItem) => [item.bg, item.en].map(entryWords);
  // a catalog word may be abbreviated in the entry ("кис"), never extended: "Милка" isn't "milk"
  const exact = CATALOG.filter((item) => names(item).some((n) => covers(n, words, (c, e) => startsOrStem(e, c))));
  return exact.length ? exact : CATALOG.filter((item) => names(item).some((n) => covers(words, n, (e, c) => startsOrStem(e, c))));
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
  | { kind: 'products'; best: ProductRow[]; all: ProductRow[]; count: number; item: CatalogItem | null; fuzzy?: boolean }
  /** Several words, only some found: the closest products, and the words nothing matched. */
  | { kind: 'similar'; best: ProductRow[]; all: ProductRow[]; count: number; missing: string[] }
  /** No product list or no match: the cheapest product of the same food type, per chain. */
  | { kind: 'type'; item: CatalogItem; best: ChainBest[] }
  | { kind: 'none' };

export function priceEntry(entry: string, rows: ProductRow[] | null, city: CityPrices | null, chains: ChainId[]): EntryPrices {
  // when the entry names a food, only that food's categories: "пиле" isn't baby food with chicken
  const types = typesOf(entry);
  const cats = types.length ? new Set(types.flatMap((i) => i.cats)) : undefined;
  const run = (typos: boolean, fullWords = false) => {
    const m = rows ? matchProducts(entry, rows, chains, cats, typos, fullWords) : [];
    return cats ? m : dropStrays(m);
  };
  const found = (matches: ProductRow[], fuzzy: boolean): EntryPrices =>
    ({ kind: 'products', ...bestAndAll(matches), item: foodTypeOf(entry, matches), ...(fuzzy && { fuzzy: true }) });
  // Exact words first (abbreviated names like "КИС.МЛЯКО" included). When only abbreviations match
  // ("кашавал" → "КАШ"), a typo of a full word ("кашкавал") is the likelier meaning.
  // Several words: abbreviations are what they mean ("кисело мляко" → "КИС.МЛЯКО").
  const exact = run(false);
  if (exact.length && (entryWords(entry).length > 1 || run(false, true).length)) return found(exact, false);
  const typo = run(true);
  if (typo.length) return found(typo, true);
  if (exact.length) return found(exact, false);
  const item = foodTypeOf(entry, []);
  const best = item && city ? bestPerChain(city, chains, item) : [];
  if (item && best.length) return { kind: 'type', item, best };
  if (rows) {
    const { matches, missing } = closestProducts(entry, rows, chains);
    const kept = dropStrays(matches);
    // every word is somewhere, but never all in one product ("бисквити" and a "Траяна" cheese): still not found
    if (kept.length) return { kind: 'similar', ...bestAndAll(kept), missing: missing.length ? missing : [entry.trim()] };
  }
  return { kind: 'none' };
}

/** Adds a typed entry: trimmed, single spaces, no blanks or case-insensitive duplicates. */
export function addEntry(list: string[], text: string): string[] {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (!clean || list.some((e) => e.toLowerCase() === clean.toLowerCase())) return list;
  return [clean, ...list];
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
