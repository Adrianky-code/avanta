# Avanta

**Spend smarter. Live better.** A grocery assistant for Bulgaria: it builds a weekly shopping list that fits your budget, from real prices at supermarkets near you.

## Where the prices come from

Large retailers in Bulgaria must report their prices to the Consumer Protection Commission (КЗП) every day. КЗП publishes the reports as open data at [kolkostruva.bg/opendata](https://kolkostruva.bg/opendata): one ZIP per day, with a CSV per retailer (settlement EKATTE code, store, product, official category, price, promo price).

Avanta uses the reports from **Lidl, Kaufland, BILLA, T MARKET, Fantastico, Бурлекс (the CBA group chain that reports to КЗП) and KAM**, which cover 115 towns. The official categories (e.g. 16 = chicken breast, 31 = eggs, 61 = potatoes) are the same for every chain, so the app compares like with like without guessing which products match.

Store locations come from OpenStreetMap: the daily workflow turns the Bulgaria extract into `stores.json`, and the phone picks the stores near you itself (the public Overpass servers are only a fallback).

## What works (MVP, P0 from the brief)

- **Onboarding**: budget (daily or weekly), household size, location with city detection or manual pick, 2/5/10/20 km radius, chains, kitchen appliances, diet, foods to avoid, strict allergies, free-text dislikes, ranked priorities, how you travel.
- **Meal planner**: plans every meal you eat at home for 7 days from 92 everyday recipes: Bulgarian staples like bob chorba, banitsa, sarmi, guvech, kavarma, mish-mash, kyufteta, baked beans and makaroni na furna; grill and restaurant classics like kyufte with shopska salad, mixed grill, chicken sach, chicken kavarma, pork schnitzel, sirene pane and supa topcheta; high-protein plates like a chicken, rice and bean bowl, chicken omelette and cottage cheese pancakes; and quick basics. Every portion is checked against a sensible range for one adult (`npm test`). It picks for your ranked priorities, variety, ingredient reuse and cost. Some dinners are cooked double so the next day's lunch is leftovers. Fresh meat and fish go early in the week unless you have a freezer. You can swap a meal or mark it "eating out", and the shopping list follows. Tap **I like this** on a recipe and Avanta plans it more often (a higher score, a softer repeat penalty and one more cook a week), still within the diet, allergies, kitchen and budget. Liked recipes are listed in Profile. Each recipe shows ingredients scaled to your household, which store to buy them at, cost per serving, approximate kcal and protein, and steps.
- **Premium meals from the savings**: on Home, pick 0–3 premium meals a week (trout with lemon and garlic, pork tenderloin with mushroom sauce, stuffed chicken, beef stew where beef is sold). When the week comes in under budget, Avanta swaps ordinary lunches or dinners for premium recipes, using at most half of what the week saves, so the shop never goes over budget. Treats go on dinners and weekends first, never two days running, and fresh meat and fish stay early in the week without a freezer. They're marked ★ on the Meals tab and can also be picked by hand with Swap. Ranking **Tastier** among your priorities does the same from onboarding or Profile (2 premium meals a week unless you choose more) and also favours richer everyday dishes. A note says plainly that this costs a little more. 11 premium recipes, including beef goulash, pork tenderloin with kashkaval and fish in butter and lemon.
- **Shopping list**: built from the meal plan. Allergens, diet conflicts, foods you avoid or dislike, and dishes your kitchen can't cook are excluded. Optional ingredients are bought only when the week needs that item anyway. If the week is over budget, it is re-planned with cheaper meals. Whole packs (or by weight) are priced, and each item says which meals it's for.
- **Store optimizer**: compares the whole list at each chain and the best two-chain split. It recommends a second store only when the saving beats the cost of the extra trip (your own value of a trip plus distance × cost per km for your travel mode).
- **Budget tracker**: log a shop from the list (receipt total, prefilled with Avanta's estimate for the ticked items) or add any expense by hand. Shows spent vs. budget for the week, spending by day and by store, estimated savings from Avanta's store choice, history week by week with weeks over budget marked, a monthly report (spent against the month's share of your budget, savings, shops, top store, comparison with last month, and the month-end total at your current pace once a week has passed) you can share, and a list of expenses you can remove. Budget weeks start on the day you started planning, so they line up with the meal plan.
- **Cheaper swaps**: on the Meals tab, up to three meals that have a cheaper recipe for the same slot that fits your priorities about as well and mostly uses food already on your list. One tap swaps it, and the list and budget update.
- **Pantry**: tap "I have this" on any list item. The meals still use it, it moves to "Already at home", and the budget frees up. "Need to buy" puts it back.
- **Cook with what you have**: on the Meals tab, up to four dishes that use food you have at home (pick it from a list, or tap "I have this" on the shopping list) plus items you've ticked, with at most one thing missing.
- **Price drops**: Avanta keeps the prices of the last two report days. When something in your plan got at least 8% cheaper per kg, litre or piece at one of your chains, the Home screen says so.
- **Shop route**: when the best plan uses two chains, the list orders them nearest first (Stop 1, Stop 2) and links each to directions in Google Maps for the way you travel.
- **Prices tab**: cheapest price per kg/l/piece at each chain for every food, plus the biggest promotions.
- **Favourites (Prices → Любими)**: type the groceries you love and the ones you buy most, brands too ("кисело мляко Балкан"). Each shows the cheapest matching product at each chain. With the online feed these are exact products; without it, the cheapest product of the same food type, labelled as such. Search (here and in Promotions/Compare) understands Latin, chat Latin ("hlqb", "6okolad") or Cyrillic, word forms ("кисели млека"), abbreviations ("КИС.МЛЯКО") and one-letter typos, suggests products while you type, and when only part of a name is found ("Бисквити Траяна") shows the closest products and says which word shops don't report, with a link to search prices online. Products КЗП doesn't list also show the chains' own nationwide offers (Kaufland, Lidl offer pages, e.g. Траяна at Kaufland) and, for reference, eBag's online price, read by the phone from eBag's public product page. Favourites (+3) and most-bought foods (+1.5) are preferred when the weekly menu is planned; excluded foods stay excluded.
- **Bulgarian and English**: the whole interface, recipe methods, money (24,95 €), amounts and dates. It follows the phone's language until you pick one on the welcome screen or in Profile. `src/i18n/i18n.test.ts` fails if any interface text lacks a Bulgarian translation.
- **Honest data labels**: report date, a warning when prices are old, promo badges, "pack size estimated" when a retailer leaves the size out of the name, and an allergen disclaimer.

Not built yet: shared shopping lists and accounts (they need a server), push notifications for price drops (needs a background fetch and notification permission).

## Run it

```bash
npm install
npx expo start          # scan the QR code with Expo Go, or press w for web
npm test                # engine tests on real Sofia price data
npx tsc --noEmit        # typecheck
```

A browser test of the whole user journey is in `scripts/e2e-journey.cjs`. [docs/production-readiness.md](docs/production-readiness.md) lists the issue register, what was tested and the release checklist.

The app works offline with prices for all 112 towns built in (3 Dec 2026; each town is read only when opened, so startup stays fast). For fresh prices every day, publish the daily feed (below) and set:

```bash
EXPO_PUBLIC_PRICE_FEED_URL=https://raw.githubusercontent.com/<owner>/<repo>/price-feed
```

## Web demo

```bash
npm run build:web-demo   # writes web-demo/, which runs from any static host or sub-folder
```

All routes are bundled into one script and paths are relative. In the browser there's no store map; "Use my location" picks the nearest town once the feed has town centres, or you pick your city; distances and directions need the phone app.

### GitHub Pages

`.github/workflows/pages.yml` runs `scripts/build-pages.mjs` on every push to `main` that changes the app, and publishes the result to the `gh-pages` branch:

- https://adrianky-code.github.io/avanta/ : the web app
- https://adrianky-code.github.io/avanta/privacy.html : the privacy policy, made from `PRIVACY.md`. Use this URL in the stores

Once, in Settings → Pages: "Deploy from a branch", branch `gh-pages`, folder `/ (root)`.

## Release builds

The app id is `app.avanta.grocery` and the icons and splash in `assets/images` are final. Store setup that is already done:

- `eas.json`: `preview` makes an installable Android APK, `production` makes store builds (build numbers go up automatically); both point the app at the daily price feed
- iPhone only (no iPad screenshots needed), export-compliance answer set (no custom encryption)
- one permission: location while the app is open, with the reason in Bulgarian and English (`locales/`); no "always" location, motion or storage permissions
- App Store listing in `store.config.json`, Google Play texts in Bulgarian and English, privacy labels and data-safety answers in [STORE_LISTING.md](STORE_LISTING.md)

To make installable builds you need a free Expo account:

```bash
npx eas-cli@latest login
npx eas-cli@latest build:configure
npx eas-cli@latest build --platform android --profile preview   # an APK you can install directly
npx eas-cli@latest build --platform ios                          # needs an Apple Developer account
```

Store submission (`eas submit`) needs a Google Play developer account and an Apple Developer account.

Both stores ask for a privacy policy URL. Use [PRIVACY.md](PRIVACY.md) (Bulgarian and English): fill in the name, address and contact email at the top of each language first. The app links to it from Profile (`src/constants/links.ts`).

## Daily price feed

`scripts/build-price-feed.mjs` downloads the latest КЗП ZIP and writes:

- `index.json`: report date, source, list of cities and the chains in each
- `cities/<ekatte>.json`: per chain and category, the 3 cheapest offers per unit (name, price, promo price, pack size)
- `stores.json`: every supermarket of the supported chains in Bulgaria from OpenStreetMap (`scripts/build-stores.mjs`, needs `osmium`)
- town centres in `index.json` (`lat`/`lon` per town, `scripts/add-town-centres.mjs`, from the same extract): when the phone can't name the place it's in (no geocoder, offline, browser), the app picks the nearest town with prices within 15 km
- Shops missing from OpenStreetMap can be added by hand in `src/data/extra-stores.ts` (BILLA Terra Mall, CBA Хали and KAM Mall Габрово in Gabrovo); directions to them search by address.
- `offers.json`: the chains' published offers still running (`[chain, name, price, oldPrice, from, to]`), from `scripts/collect-promos.mjs`.
- `ebag.json`: eBag product ids and URL names from its public sitemap (`scripts/build-ebag-index.mjs`); no prices.
- `products/<ekatte>.json`: every food product in the town, cheapest per product (`[chain, category, name, price, promo, promoEnd]`). Used by Favourites, downloaded only when that view opens. Not built into the app (Gabrovo: 3,500 products, 290 KB, about 53 KB compressed).

```bash
npm run build:feed -- --out feed                       # latest day
npm run build:feed -- --date 2026-12-02 --out feed     # a given day
npm run build:feed -- --out feed --bundle all   # also refresh the prices built into the app
```

### Trip costs

Whether a second store is worth it counts the user's own amount (1, 3 or 5 €, or any amount typed) plus getting there and back:

- by car: fuel for the round trip to the chain's nearest shop (straight line × 1.3 by road, 7 l/100 km, the average of petrol and diesel). Pump prices come from the European Commission's Weekly Oil Bulletin (`scripts/collect-fuel.mjs`, `fuel` in the feed); nothing about the user's car is asked
- by city transport: two single tickets at the town's fare (`src/data/travel.ts`: София, Пловдив, Варна, Бургас, Русе, Стара Загора, Плевен; other towns 0.80 €, the most common fare)

### Promo end dates

The КЗП data has promo prices but not when they end. `scripts/collect-promos.mjs` reads the dates from the chains' public offer pages:

| Chain | Source | What you get |
|---|---|---|
| Kaufland | /aktualni-predlozheniya/oferti.html | exact dates for each offer |
| Lidl | offer lists linked from the home page | exact store dates for each product |
| BILLA | /promocii | the weekly brochure's dates ("Brochure until…") |
| T MARKET | not collected | its robots.txt disallows the offer pages |
| Fantastico | not collected | the site refuses automated requests |

The collector follows robots.txt, waits 3 seconds between requests, identifies itself, and fetches only those pages, once a day. `build-price-feed.mjs --promos promos.json` then matches each КЗП promo to a collected one: same chain, same promo price, similar product name, and running on the report date. A match adds `pe` (last day) to the offer. On the 3 Dec 2026 data, 1,283 promo offers got an exact date and 1,723 BILLA offers got the brochure date, out of 6,573.

```bash
node scripts/collect-promos.mjs --out promos.json
npm run build:feed -- --out feed --promos promos.json
```

Behind a proxy, Node's fetch needs `NODE_USE_ENV_PROXY=1`.

`.github/workflows/price-feed.yml` collects promo dates and builds the feed every morning and publishes the result to the `price-feed` branch. The repository must be public for `raw.githubusercontent.com` to serve it; otherwise host the folder anywhere static (GitHub Pages, Cloudflare R2, Supabase Storage).

## Brand

Logo, icons, colours and how to rebuild them: [`assets/brand/README.md`](assets/brand/README.md).

## Code map

```
scripts/build-price-feed.mjs   КЗП open data → compact JSON feed
scripts/collect-promos.mjs     promo end dates from the chains' offer pages
src/data/catalog.ts            foods ↔ КЗП categories, tags, allergens, nutrition, chains
src/data/recipes.ts            recipes: ingredients per serving, appliances, steps
src/engine/                    pricing, meal planner → shopping list, store optimizer, budget,
                               swaps / price drops / route (extras.ts), + tests
src/services/                  feed loading/caching, OpenStreetMap stores, location/city matching
src/i18n/                      t() / tn(), Bulgarian dictionary (bg.ts), formats
src/state/                     saved profile, purchases, data provider
src/screens/                   onboarding, home, meals, recipe, list, prices, budget, profile
src/app/                       Expo Router routes (tabs + onboarding)
```

## Known limits

- Prices are what the chains report to КЗП. Shelf prices can differ. Promo end dates exist only where a chain publishes them (Kaufland, Lidl, BILLA brochure), and a name match can occasionally pick the wrong product.
- Prices are per chain per town. Within a town, chains price almost identically in every store (checked on Sofia data), but small differences are possible.
- Some retailers leave the pack size out of product names. Avanta then assumes the usual size for that category and labels it.
- Favourites need the online feed for exact brands; without it they show food-type prices. Matching is by words, so a general word ("шоколад") can also find e.g. a chocolate croissant; the product name is always shown. КЗП doesn't cover most sweets, snacks and drinks, and checkout-only discounts (BILLA Card, "2nd free") aren't in the data.
- Spending is stored only on the phone. There are no accounts or sync yet, so it's lost if the app is deleted.
- Nutrition values are typical figures per food, not from product labels.
- Stores missing from OpenStreetMap aren't shown. Anyone can add them at openstreetmap.org; the list is rebuilt daily.
