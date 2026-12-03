# Avanta

**Spend smarter. Live better.** A grocery assistant for Bulgaria: it builds a weekly shopping list that fits your budget, from real prices at supermarkets near you.

## Where the prices come from

Large retailers in Bulgaria must report their prices to the Consumer Protection Commission (КЗП) every day. КЗП publishes the reports as open data at [kolkostruva.bg/opendata](https://kolkostruva.bg/opendata): one ZIP per day, with a CSV per retailer (settlement EKATTE code, store, product, official category, price, promo price).

Avanta uses the reports from **Lidl, Kaufland, BILLA, T MARKET and Fantastico**, which cover 112 towns. The official categories (e.g. 16 = chicken breast, 31 = eggs, 61 = potatoes) are the same for every chain, so the app compares like with like without guessing which products match.

Store locations come from OpenStreetMap (Overpass API).

## What works (MVP, P0 from the brief)

- **Onboarding**: budget (daily or weekly), household size, location with city detection or manual pick, 2/5/10/20 km radius, chains, kitchen appliances, diet, foods to avoid, strict allergies, free-text dislikes, ranked priorities, how you travel.
- **Shopping list**: picks food by group and priority; removes allergens, diet conflicts, things you avoid or dislike, and food your kitchen can't cook; trims quantities and then items to fit the budget; prices whole packs (or by weight).
- **Store optimizer**: compares the whole list at each chain and the best two-chain split. It recommends a second store only when the saving beats the cost of the extra trip (your own value of a trip plus distance × cost per km for your travel mode).
- **Prices tab**: cheapest price per kg/l/piece at each chain for every food, plus the biggest promotions.
- **Honest data labels**: report date, a warning when prices are old, promo badges, "pack size estimated" when a retailer leaves the size out of the name, and an allergen disclaimer.

Not built yet (P1/P2 from the brief): meal planner and recipes, budget tracker with real spend, substitutions, price alerts, pantry, shared lists, route planning.

## Run it

```bash
npm install
npx expo start          # scan the QR code with Expo Go, or press w for web
npm test                # engine tests on real Sofia price data
npx tsc --noEmit        # typecheck
```

The app works offline from a bundled snapshot (Sofia, Plovdiv, Varna, Burgas, 2 Dec 2026). For live prices in every city, publish the daily feed (below) and set:

```bash
EXPO_PUBLIC_PRICE_FEED_URL=https://raw.githubusercontent.com/<owner>/<repo>/price-feed
```

## Daily price feed

`scripts/build-price-feed.mjs` downloads the latest КЗП ZIP and writes:

- `index.json`: report date, source, list of cities and the chains in each
- `cities/<ekatte>.json`: per chain and category, the 3 cheapest offers per unit (name, price, promo price, pack size)

```bash
npm run build:feed -- --out feed                       # latest day
npm run build:feed -- --date 2026-12-02 --out feed     # a given day
npm run build:feed -- --out feed --bundle 68134,56784,10135,07079   # also refresh the bundled snapshot
```

`.github/workflows/price-feed.yml` runs it every morning and publishes the result to the `price-feed` branch. The repository must be public for `raw.githubusercontent.com` to serve it; otherwise host the folder anywhere static (GitHub Pages, Cloudflare R2, Supabase Storage).

## Code map

```
scripts/build-price-feed.mjs   КЗП open data → compact JSON feed
src/data/catalog.ts            foods ↔ КЗП categories, tags, allergens, priority fit, chains
src/engine/                    pricing, list generation, store optimizer (+ tests)
src/services/                  feed loading/caching, OpenStreetMap stores, location/city matching
src/state/                     saved profile, data provider
src/screens/                   onboarding, home, list, prices, profile
src/app/                       Expo Router routes (tabs + onboarding)
```

## Known limits

- Prices are what the chains report to КЗП. Shelf prices can differ, and promo end dates aren't in the data.
- Prices are per chain per town. Within a town, chains price almost identically in every store (checked on Sofia data), but small differences are possible.
- Some retailers leave the pack size out of product names. Avanta then assumes the usual size for that category and labels it.
- The free public Overpass servers can be slow or rate-limited. A production app should cache store locations on its own server.
