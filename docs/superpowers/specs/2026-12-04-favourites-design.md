# Favourites and "most bought" — design

Date: 4 December 2026
Status: approved, built

Dependency: exact products need the daily price feed running (GitHub Actions → Price feed) and internet. Until then, entries show the food-type fallback.

## Why

The owner uses Avanta every day in Gabrovo. They want to type the groceries they love and the ones they buy most, and get two things back:

1. **The best current price for each one**, across the stores in their town.
2. **A menu built around them**: favourites lead the weekly menu; "most bought" tells the app their habits so the menu fits them better.

Receipts they shared (BILLA 714, Gabrovo) show what "most bought" looks like in practice: кисело мляко, chicken, pork, tomatoes, cucumbers, bananas, plus sweets and snacks.

## Goals

- Two lists the user types freely, in Bulgarian or English, brand names allowed: **Любими** (favourites) and **Купувам най-често** (most bought).
- For each entry: the cheapest matching product at each chain in the user's town, with shelf price, promo price and promo end date where known.
- Exact products when the full product list for the town is available; otherwise the cheapest product of the same food type, clearly labelled as such.
- Recipes that use the user's favourite and most-bought foods are preferred when the weekly menu is planned. Favourites weigh more than most bought.
- Works in Bulgarian and English like the rest of the app.

## Non-goals

- Reading receipts automatically (photo or text). The user types entries.
- Detecting "most bought" from purchases. Spending is logged as totals, not items.
- New recipes. The app has about 40; this changes which are picked, not what exists.
- Adding a favourite to the shopping list with one tap (possible later).
- Price alerts or notifications.

## Anti-goals (would count as failure even if it technically works)

- Showing a price for the wrong product without saying it is a different product. A type-level fallback must say "cheapest <food type>", never present itself as the brand the user typed.
- Claiming a price for products КЗП doesn't cover (most sweets, snacks, broths, game meat). These must say plainly that no official price is reported.
- Forcing favourites into every day so the menu becomes repetitive or breaks the budget.
- Slowing down app start or the offline experience.

## Constraints and facts

- Price source: КЗП open data, one file per chain per day. It covers about 100 basic product types; from two real receipts, 7 of 19 items were reported, and those prices matched the receipts.
- The current city file keeps only the 3 cheapest products per КЗП category per chain, so most brands are missing from it.
- A full food product list per town is small: Sofia 3,916 products (61 KB compressed), Gabrovo 2,359 (35 KB), Shumen 632 (10 KB).
- The app has 5 tabs; iOS shows at most 5 before hiding the rest under "More". No new tab.
- Prices built into the app (115 towns) only hold the top-3 lists. The full lists come only from the daily feed online.
- Checkout-only discounts (BILLA Card, "2nd free") aren't in the data. Out of scope; the screen doesn't claim them.

## Approaches considered

- **A. Full product list per town, downloaded when needed.** Exact brands, but nothing offline or before the daily feed runs.
- **B. Food types only** (pick from the app's ~60 foods). Works offline, but no brands.
- **C. Both (chosen by the owner).** Type anything. With the full list, show exact products; without it, fall back to the cheapest product of the matching food type, labelled as such.

## Design

### Data: full product list per town

- `scripts/build-price-feed.mjs` also writes `products/<ekatte>.json` for each town: every food product (КЗП categories 1–73) of the supported chains, cheapest price seen in that town per product code.
- Compact rows: `[chain, category, name, price, promoPrice|null, promoEnd|null]`. Promo end dates come from the same matcher as today.
- Not bundled into the app. The app downloads it only when the Favourites view is opened, with the daily feed URL set, and caches it per town (same cache helper as city files, so an older copy is used offline).

### Matching an entry to products

- Normalise both sides: lower case, Latin and Cyrillic kept, punctuation removed, numbers and units dropped, words compared by their first 5 letters (the same idea as the promo matcher, so "кис. мляко" finds "КИСЕЛО МЛЯКО").
- A product matches when **every** word of the entry starts a word of the product name (so "Балкан мляко" doesn't match every milk, and "пиле" finds "ПИЛЕШКО ФИЛЕ"). *(Builder's call: prefix match, so short words like "пиле" work.)*
- Per chain, show the cheapest match by effective price (promo if any). Chains with no match are left out of that entry; if none match, the fallback below applies. Tapping the entry lists all matching products, cheapest first, up to 20.
- **Food type of an entry**: the catalog food whose Bulgarian or English name matches the entry; if none, the most common КЗП category among the matched products, mapped to the catalog food that owns that category. Unknown when neither works.
- **Fallback** (no full list, or no product matches): if the food type is known, show the cheapest product of that type per chain from the city file, labelled "Cheapest <food type>". If not, show "No official price reported for this product".

### Menu

- Profile gains `favourites: string[]` and `oftenBought: string[]` (saved on the phone like the rest of the profile).
- Their food types become two sets of catalog item ids.
- The planner's recipe score gets a bonus when a required ingredient is in those sets, once per recipe: favourites +3, most bought +1.5. *(Tuned while building: +1.2/+0.6 per ingredient barely moved the menu, and per-ingredient bonuses let tomatoes take over the week.)* This sits next to the existing priority, variety and budget terms, so variety limits and the budget still win when they must.
- Foods the user excluded (diet, allergies, dislikes) stay excluded even if typed as a favourite.

### Screen

Inside **Цени** (Prices), a third chip next to Сравни and Промоции: **Любими**.

Example layout (prices are illustrative):

```
Цени
[Сравни] [Промоции] [Любими]

Любими
[ Добави продукт…            ] [+]
 Кисело мляко Балкан              ×
   BILLA      1,02 €
   Kaufland   0,89 €  промо, до нд 7.12
   Бурлекс    1,09 €
 Шоколад Lacmi                    ×
   Няма официална цена за този продукт

Купувам най-често
[ Добави продукт…            ] [+]
 Пиле                              ×
   Най-евтино пиле: Lidl 3,06 €/кг
```

- The chains shown are the user's chosen chains that have prices in their town, cheapest first.
- Most-bought entries show prices too, the same way. *(Builder's call: the owner asked for prices on favourites; showing them for most bought costs nothing extra and is useful.)*
- Empty state for each list: one line saying what the list does and an example to type.
- When the full list is still downloading: the entries show the type-level fallback first, then update.
- A short note at the bottom: "Official КЗП prices. Checkout discounts like BILLA Card aren't included."

### Where entries can be added

Only on the Любими view. No onboarding step, so onboarding stays as short as it is.

## Testing

- Unit tests for normalising and matching (receipt names like "БАЛКАН КИС.МЛЯКО", "Кисело мляко Балкан 3.6% 400г"), food-type detection, fallback labels, and the planner bonus (a favourite food appears in the week more often than without it, budget still respected).
- Feed builder test for the product-list rows.
- Browser check of the Любими view in Bulgarian and English at 390 px and 360 px, with and without a product list.

## Left to the builder

- Exact bonus values may be tuned if tests show the menu becomes repetitive.
- Copy wording, within the rules above.
- Whether the product list is fetched once per day or on every open of the view (once per day preferred).
