# Production readiness

Status on 6 December 2026, after the final engineering pass and a last check of data, privacy and usability (see "Final check" below). The design was not changed. The only visible additions are an error line under amount fields, a "Something went wrong" screen, and confirmation before deleting on the web.

## What Avanta is, technically

- **App.** Expo SDK 58 with expo-router, React Native and the React Compiler, in TypeScript.
- **No backend, accounts or database server.** Everything the user enters stays on the phone, in AsyncStorage:
  - profile
  - list ticks
  - spending
  - price snapshots
- **The price feed.** A GitHub Action rebuilds static JSON files daily (`.github/workflows/price-feed.yml`, branch `price-feed`). Sources:
  - КЗП's open price data
  - the chains' offer pages
  - OpenStreetMap shops and town centres
- **Fetched on demand from the phone:**
  - eBag product pages, only for the user's own favourites
  - public Overpass servers, only when the store list is missing
- **No AI or LLM calls.** Meal planning and store choice are deterministic code in `src/engine/`.

So the brief's sections on authentication, server databases, indexes, pagination and AI token costs don't apply. The matching risks were checked instead: data on the phone, the feed, and the planner's run time.

## Final check (6 December 2026)

| # | Finding | Status |
|---|---|---|
| F.1 | BILLA didn't send its prices to КЗП for 5 December (it did for 1–4 December). The feed dropped BILLA from every town, including Gabrovo | Fixed. When a chain is missing from the newest report, the feed takes its last report from up to 3 days before and marks the date. The app names the chain and its date ("BILLA didn't report a newer day: its prices are from 4 Dec") and calls them outdated after 3 days |
| F.2 | The phone's place-name lookup sent the exact location to Apple or Google, while the privacy policy says it stays on the phone | Fixed. The town is found on the phone from the feed's town centres only. Privacy policy updated |
| F.3 | eBag now answers Avanta's crawler with an empty sitemap (other agents get the full one), so the daily eBag index step failed | We take that as a no and don't disguise the request. The last index (5 December) is kept; new eBag products won't be found until eBag allows it again. Product pages opened from the phone still work |
| F.4 | "Свинско филе" was priced from pork leg too, so the label promised more than the price | Fixed: "Свинско филе или бут" |
| F.5 | Lidl reports its weekly offers to КЗП as the shelf price, without a promo flag, so they show no end date | Open: a data limit. The next day's report replaces them |
| F.6 | No store in Gabrovo reports beef to КЗП | Open: a data limit. Beef dishes are left out there; the app says why |
| F.7 | Privacy policy: name, address and contact email are still blank | Open: only the owner can fill them in |

The offline snapshot in the app was rebuilt from the 5 December report, with BILLA from 4 December and promo end dates.

## Where each price comes from

The brief asks to keep confirmed, catalogue, estimated and unverified prices apart. Avanta labels each one in the app:

| Kind | Source | How it's shown |
|---|---|---|
| Confirmed (official) | The price each chain reports to КЗП for the report day | "Official КЗП data" with the report date. Older than 3 days: "May be outdated" |
| Promotion | A КЗП promo price. The end date comes from the chain's offer page or weekly brochure | Promo badge with "was" price, "Until …", "Brochure until …", "Ends today". **The day after a promo ends, the shelf price is used again** (new this pass) |
| Catalogue | The chains' own published offers (Kaufland, Lidl) | Separate "Chain offers" section in Favourites, with dates |
| Estimated | Pack size missing from the product name, so the category's usual size is assumed | "Pack size estimated" badge |
| Online reference | eBag product page, read by the phone | "Online at eBag (for reference)" |
| Unavailable | The user's stores don't sell it | "Not found at your stores" / "No official price", never a made-up number |

## Issue register

**Status values:** *Fixed* means fixed and covered by a test or the browser journey. *Open* means it can't be done from here, or it's a known limit.

### P0: critical

| # | Issue | Status |
|---|---|---|
| 0.1 | The plan was checked against the cheapest price at any chain, but the app recommends 1–2 stores. A week could show "within budget" while the recommended shop went over it | Fixed (previous pass) |
| 0.2 | A purchase or tick saved in the first second after opening could overwrite the saved history | Fixed (previous pass) |
| 0.3 | One damaged saved field (wrong type, old version) could crash every screen with no way out. Example: a budget that isn't a number | Fixed. Each profile field is checked on load and only bad values fall back to defaults, so allergies keep every valid entry. Damaged purchases are left out of totals |
| 0.4 | A crash in any screen showed a blank app | Fixed. A root error screen with "Try again" redraws from the saved data. The error goes to the device log only |

### P1: major functional problems

| # | Issue | Status |
|---|---|---|
| 1.1 | Ended promotions still counted. An old saved feed, or a report a few days old, planned and showed discounts that were over | Fixed. A promo price is dropped after its last day, for the plan, list, prices, favourites and the price-drop card. This also happens when the app stays open past midnight or comes back from the background a day later |
| 1.2 | Amount fields accepted anything starting with a number: "12abc" was read as 12, "1.2.3" as 1.2, "2450" by mistake was kept | Fixed. Strict parsing on the receipt, expense and budget fields, with a visible message. Save stays off until the amount is valid. Limits: expense ≤ €2000, budget ≤ €7000 a week or €1000 a day. Switching weekly/daily stays within them, and saved budgets are rounded to cents |
| 1.3 | "Start over" on the web deleted everything without asking. Removing an expense on the web didn't ask either | Fixed. A confirmation dialog first |
| 1.4 | "Start over" kept the old list ticks in memory, so they came back after the new setup | Fixed |
| 1.5 | "Start over" could race with a save: a setting chosen right after could be erased by the deletion still running, or an older save could bring the old profile back | Fixed. Saves wait for the deletion to finish |
| 1.9 | Damaged saved purchases (P0 fix 0.3) were left out of the totals but then deleted for good at the next save | Fixed. They're kept in storage untouched, only not counted |
| 1.6 | A wrong or damaged file from the feed server (e.g. an HTML error page, another town's file) went straight into the app | Fixed. The feed's index, town prices, products, stores and offers are shape-checked. A bad download is treated like a failed one and the saved copy is used |
| 1.7 | Search problems: abbreviations, word forms, brands, multipacks, ended chain offers | Fixed (previous pass) |
| 1.8 | Town from GPS only worked with a place-name service | Fixed (previous pass): town centres are in the feed |

### P2: reliability and performance

| # | Issue | Status |
|---|---|---|
| 2.1 | The store recommendation was computed twice per change (planner, then the data layer) | Fixed. The planner's result is reused. The fuzz test still finds 0 problems in 1380 random plans, at most 7 ms each |
| 2.2 | After "Start a new week" the Budget tab could show an empty future week | Fixed. The shown week never goes past the current one |
| 2.3 | The "why isn't X on my list" reason "not sold in your selected stores" was English in the Bulgarian app | Fixed |
| 2.4 | Opening a link (directions, eBag, privacy policy) failed silently if the phone couldn't open it | Fixed. A message is shown |
| 2.5 | On iPhone the keyboard could cover the receipt and expense fields | Fixed. The scroll view moves the content up |
| 2.6 | A recipe link with a huge portion count scaled the amounts absurdly | Fixed. Capped at 50 |
| 2.7 | The eBag "not found" result was kept for the whole session | Fixed (previous pass) |

### P3: minor

| # | Issue | Status |
|---|---|---|
| 3.1 | Text fields weren't labelled for screen readers | Fixed. Each field carries its label |
| 3.2 | Chain-offer "starts on" date used UTC, so it was off by a day around midnight | Fixed. Local date |
| 3.3 | `npm audit`: 3 moderate advisories in Expo's build tooling (`@expo/fingerprint` → `minimatch`). They aren't in the app bundle, and the suggested fix downgrades Expo | Open. Take the patched Expo release when it comes out |
| 3.4 | The Home "left over" figure doesn't count items the recommended stores don't sell. Their number is shown below it, and the planner's budget check does count them | Open, by design |

## Review

A separate code review of this pass found 6 issues:

- **5 were real and are fixed:** budget limits when switching weekly/daily, ended promos when the app stays open, the price-drop card, deleted damaged purchases, and the reset race.
- **The sixth was not a bug.** It said the error screen could show the wrong language. In fact the language defaults to the phone's until the profile has loaded.

## Tests that were run

- `npm test`: 90 tests pass. They cover the engine on real Sofia prices, search, the budget maths, ended promos, amount parsing, damaged profile and purchase data, feed checks, i18n completeness, and the feed scripts.
- `npx tsc --noEmit` and `npx expo lint`: clean.
- Planner fuzz: 1380 random profiles across all towns (diets, allergies, budgets, household sizes, premium meals) → 0 problems, at most 7 ms per plan.
- `scripts/e2e-journey.cjs` in Chromium, 35/35 checks:
  - onboarding with an invalid then valid budget, GPS town, stores, vegetarian diet and a gluten allergy
  - plan within budget, list, price comparison, meals, recipe
  - tick items, log a shop with a malformed then valid amount, budget remaining = budget − spent, manual expense
  - restart with profile, ticks and spending kept
  - offline restart running on the saved prices
  - damaged saved data: app opens, valid spending kept, the damaged entry stays on disk after a new expense
  - "Start over" deletes everything, and onboarding is still shown after a restart
  - location permission refused: town picked by hand
- Earlier passes also checked every screen in BG and EN at 360 and 390 px: no overflow and no page errors.

### Running the browser journey

```bash
EXPO_OFFLINE=1 EXPO_PUBLIC_PRICE_FEED_URL=./feed node scripts/build-web-demo.mjs /tmp/avanta-web
cd /tmp/avanta-web && mkdir feed && git -C <repo> archive origin/price-feed | tar -x -C feed
python3 -m http.server 8095 &
AVANTA_URL=http://localhost:8095/index.html node <repo>/scripts/e2e-journey.cjs
```

## Not verified from here

- **Real iPhone and Android devices.** The iOS and Android bundles build, but nothing has run on a phone yet.
  - Before release, install a `preview` APK and a TestFlight build.
  - On each one, go through the journey above once, including location permission and the keyboard over the receipt field.
- **Tablets.** `supportsTablet` is off on iOS. On Android tablets the phone layout is centred at a fixed width.
- **`expo-doctor`.** 2 of 20 checks need Expo's servers, which this environment can't reach. The other 18 pass.

## Deployment checklist

1. **Daily feed.** The `price-feed` workflow runs every day. Check that the latest run is green and that `index.json` on the `price-feed` branch has today's or yesterday's date.
2. **Builds.**
   - `eas.json` already points `preview` and `production` at the feed.
   - Run `npx eas-cli@latest build --platform android --profile preview` and test the APK on a phone.
   - Then build `production` for both stores.
3. **Privacy policy.** Fill in the name, address and contact email in `PRIVACY.md`. Publish it at the URL in `src/constants/links.ts`.
4. **Store listings.** Use `store.config.json` and `STORE_LISTING.md`: texts, privacy labels, data-safety answers.
5. **Secrets.** None. The only build variable is the public feed URL, and the app sends no keys.
6. **After release.**
   - Watch the feed workflow.
   - Watch for promo-end-date failures. The workflow falls back to yesterday's offers when that step fails.
