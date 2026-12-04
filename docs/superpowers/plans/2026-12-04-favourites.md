# Favourites and "most bought" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two typed lists (Любими, Купувам най-често) in the Prices tab that show the best price per chain for each entry and steer the weekly menu toward those foods.

**Architecture:** The feed builder writes a full product list per town (`products/<ekatte>.json`). A pure engine module (`src/engine/favourites.ts`) matches typed entries to products or, failing that, to a catalog food type and prices it from the city file. The planner reads the same food-type mapping for a score bonus. The screen is a third mode of `src/screens/deals.tsx`, drawn by a new `src/screens/favourites.tsx`.

**Tech Stack:** Expo SDK 58, React Native, TypeScript, AsyncStorage, `node:test` via `tsx --test`.

**Spec:** `docs/superpowers/specs/2026-12-04-favourites-design.md`

## Global Constraints

- Product rows: `[chain, category, name, price, promoPrice|null, promoEnd|null]`, food categories 1–73 only, cheapest per product code per town.
- Products file is not bundled; downloaded only when `EXPO_PUBLIC_PRICE_FEED_URL` is set; cached per town; fetched at most once per app session per town.
- A type fallback is labelled "Cheapest {food}"; no match at all says "No official price reported for this product". Never present a type price as the typed brand.
- Planner bonus once per recipe that uses a liked food: favourites +3, most bought +1.5 (tuned from the spec's +1.2/+0.6 per ingredient, see spec). Excluded foods stay excluded.
- No new tab, no onboarding step. All copy through `t()` with a Bulgarian translation (i18n test enforces it).
- Footer copy: "Official КЗП prices. Checkout discounts like BILLA Card aren't included."

## Review Focus

1. Abbreviated receipt names ("БАЛКАН КИС.МЛЯКО") must match an entry typed in full ("кисело мляко балкан") → words match when either is a prefix of the other (≥3 letters). Test in Task 2.
2. Entry of only numbers/units/stop words ("500 г", "%") → no match, no crash, no list of everything. Test in Task 2.
3. Duplicate entries (same text, different case/spacing) → added once. Test in Task 2 (`addEntry`).
4. A favourite the user also excluded (e.g. vegetarian + "пиле") → bonus ignored, never planned. Test in Task 3.
5. Products file missing, offline, or old cache → falls back to type-level prices without an error state. Covered by `priceEntry(entry, null, …)` test in Task 2; UI check in Task 4.

---

### Task 1: Product list in the feed builder

**Files:**
- Modify: `scripts/build-price-feed.mjs` (inside `main()`, the per-city loop; plus a new export)
- Test: `scripts/products.test.mjs`

**Interfaces:**
- Produces: `export function productRows(cityPrices, promoEnd)` where `cityPrices` is `{ [chain]: { [cat]: Map<code, {name, price, promo}> } }` and `promoEnd(chain, {n, p, pp})` returns `{pe}`|`null`. Returns rows `[chain, cat:number, name, price, promo|null, pe|null]` sorted by chain, then category, then effective price.
- Produces file: `<out>/products/<ekatte>.json` = `{ date, ekatte, rows }`.

- [ ] **Step 1: Failing test** `scripts/products.test.mjs`: build a city with two products in kaufland cat 7 (one with promo 0.89 < 1.09) and one lidl cat 16; `promoEnd` stub returns `{pe:'2026-12-07'}` for promo rows. Assert rows equal
  `[['kaufland',7,'Кисело мляко Б',1.09,0.89,'2026-12-07'],['kaufland',7,'Кисело мляко А',1.2,null,null],['lidl',16,'Пилешко филе',6.5,null,null]]`.
- [ ] **Step 2:** `npx tsx --test scripts/products.test.mjs` → FAIL (`productRows` not exported).
- [ ] **Step 3:** Implement `productRows`; in `main()` call it per city and write `products/<ekatte>.json` (mkdir `products`). Update the header comment's Output list.
- [ ] **Step 4:** Test passes; run the builder on the local zip (`--out $SP/feed-latest --zip $SP/kk/d.zip --date 2026-12-03 --promos $SP/promos.json --bundle all`) and check `products/<Gabrovo ekatte>.json` has ~2,359 rows.
- [ ] **Step 5:** Add `scripts/products.test.mjs` to the `test` script glob if not covered (`scripts/*.test.mjs` already is); commit.

### Task 2: Matching and pricing engine

**Files:**
- Create: `src/engine/favourites.ts`, `src/engine/favourites.test.ts`
- Modify: `src/types.ts` (types), `src/engine/pricing.ts` (move `bestPerChain` here from `deals.tsx`), `src/screens/deals.tsx` (import it)

**Interfaces:**
- Produces in `src/types.ts`:
  `type ProductRow = [chain: ChainId, cat: number, name: string, price: number, promo: number | null, promoEnd: string | null]`;
  `type ProductList = { date: string; ekatte: string; rows: ProductRow[] }`.
- Produces in `pricing.ts`: `type ChainBest = { chain; offer: Offer; unitPrice: number }`, `bestPerChain(city, chains, item): ChainBest[]` (unchanged logic from deals.tsx).
- Produces in `favourites.ts`:
  - `entryWords(text: string): string[]` — lower case, split on anything not a letter, drop words with digits, words <3 letters and units/stop words (`кг гр мл бр литър kg ml pcs`), truncate to 5 letters.
  - `matchProducts(entry: string, rows: ProductRow[], chains: ChainId[]): ProductRow[]` — every entry word matches some product word (either is a prefix of the other); only `chains`; sorted by effective price; empty when the entry has no words.
  - `foodTypeOf(entry: string, matches: ProductRow[]): CatalogItem | null` — first catalog item where all entry words are in its bg or en name or all its name words are in the entry; else the catalog item owning the most common category among `matches`; else null.
  - `type EntryPrices = { kind: 'products'; best: ProductRow[]; all: ProductRow[]; item: CatalogItem | null } | { kind: 'type'; item: CatalogItem; best: ChainBest[] } | { kind: 'none' }`
  - `priceEntry(entry, rows: ProductRow[] | null, city: CityPrices | null, chains): EntryPrices` — `best` = cheapest per chain (cheapest chain first), `all` ≤ 20.
  - `addEntry(list: string[], text: string): string[]` — trims, collapses spaces, ignores empty and case-insensitive duplicates.
  - `likedItems(profile: Pick<Profile,'favourites'|'oftenBought'>): Map<string, number>` — catalog id → 1.2 (favourite) or 0.6 (most bought), via `foodTypeOf(entry, [])`.

- [ ] **Step 1: Failing tests** (`favourites.test.ts`, fixture rows hand-written, city = bundled Gabrovo):
  - `matchProducts('кисело мляко балкан', rows)` includes `'БАЛКАН КИС.МЛЯКО 400Г'` and excludes `'ВЕРЕЯ КИСЕЛО МЛЯКО'`; `matchProducts('пиле', rows)` includes `'ПИЛЕШКО ФИЛЕ'`; `matchProducts('500 г', rows)` is `[]`.
  - `matchProducts` with chains `['billa']` returns only billa rows; results sorted by `promo ?? price`.
  - `foodTypeOf('Кисело мляко Балкан', []).id === 'yogurt'`, `foodTypeOf('пиле', []).id === 'chicken_breast'`, `foodTypeOf('bananas', []).id === 'bananas'`, `foodTypeOf('Шоколад Lacmi', []) === null`, and with matches all in cat 7 `foodTypeOf('Верея', matches).id === 'yogurt'`.
  - `priceEntry('кисело мляко', rows, city, chains).kind === 'products'` with one `best` row per chain; `priceEntry('кисело мляко', null, city, chains).kind === 'type'` with `item.id === 'yogurt'`; `priceEntry('Шоколад Lacmi', null, city, chains).kind === 'none'`.
  - `addEntry(['Пиле'], '  пиле ')` deep-equals `['Пиле']`; `addEntry([], '   ')` is `[]`.
  - `likedItems({favourites:['пиле'], oftenBought:['пиле','банани']})` gives `chicken_breast → 1.2`, `bananas → 0.6`.
- [ ] **Step 2:** `npx tsx --test src/engine/favourites.test.ts` → FAIL (module missing).
- [ ] **Step 3:** Implement; move `bestPerChain` + `ChainBest` to `pricing.ts`.
- [ ] **Step 4:** Tests pass; `npx tsc --noEmit` clean.
- [ ] **Step 5:** Commit.

### Task 3: Profile fields and planner bonus

**Files:**
- Modify: `src/types.ts` (`Profile.favourites: string[]`, `Profile.oftenBought: string[]`), `src/state/profile.tsx` (defaults `[]`), `src/engine/planner.ts` (`Ctx.liked`, bonus in `score`), test profiles in `src/engine/*.test.ts`
- Test: `src/engine/engine.test.ts`

**Interfaces:**
- Consumes: `likedItems` (Task 2).
- In `score`: add the largest `ctx.liked` bonus among non-optional ingredients, once per recipe. `ctx.facts` already contains only allowed items, so exclusions hold.

- [ ] **Step 1: Failing tests:**
  - `favourites lead the menu`: Sofia, `base` profile; count meals whose recipe uses `chicken_breast` with `favourites: []` vs `['пилешко филе']`; assert the second is greater and `plan.overBudget === false`.
  - `excluded favourites stay out`: `diet: 'vegetarian', favourites: ['пиле']` → no meal uses a `meat` item.
- [ ] **Step 2:** Run → FAIL (first test equal counts).
- [ ] **Step 3:** Implement; add `favourites: [], oftenBought: []` to `DEFAULT_PROFILE` and to test fixtures that build a full `Profile`.
- [ ] **Step 4:** All tests pass, tsc clean. If the favourite fills more than 2 meals of a slot, check `MAX_USES` still caps it (it does: caps by cooks).
- [ ] **Step 5:** Commit.

### Task 4: Feed service and the Любими view

**Files:**
- Modify: `src/services/feed.ts` (`loadProducts`), `src/screens/deals.tsx` (third chip, mode `'favs'`, hide search field in that mode), `src/i18n/bg.ts` (via scratchpad generator)
- Create: `src/screens/favourites.tsx`

**Interfaces:**
- Produces: `loadProducts(ekatte: string): Promise<ProductList | null>` — null without feed URL; uses `cached('feed:products:<ekatte>')`; memoised per session in a module `Map`.
- `Favourites({ city, chains })` component: two sections (`Favourites`/`I buy most often`), each a `Field` + `+` button (submit on enter too), entries with `×` (accessibilityLabel "Remove {name}"), empty-state hint, prices per entry:
  - products: per chain `ChainDot · chain · price` (promo price + `PromoEnd` badge when present) and the product name muted; tap toggles the full list (≤20).
  - type: "Cheapest {food}: " heading then per-chain rows from `ChainBest` (unit price `/кг`).
  - none: "No official price reported for this product".
  - footer note (Global Constraints copy).

- [ ] **Step 1:** Implement `loadProducts`, the component and the chip.
- [ ] **Step 2:** Regenerate the Bulgarian dictionary for new keys; `npx tsx --test` i18n test passes.
- [ ] **Step 3:** `npx tsc --noEmit`, `EXPO_OFFLINE=1 npx expo lint`, full `npm test` clean.
- [ ] **Step 4:** Browser check (dev server, Playwright) at 390 px and 360 px, BG and EN: add "кисело мляко", "пиле", "Шоколад Lacmi"; once with no feed URL (type fallback / none) and once with a local feed server serving `$SP/feed-latest` (exact products). No overflow, × works, entries survive reload.
- [ ] **Step 5:** README: describe Любими; commit and push.
