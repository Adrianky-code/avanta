# Store listing texts

The App Store listing (English) lives in `store.config.json` and is pushed with `eas metadata:push` after the first build is uploaded. The App Store has no Bulgarian listing language, so Bulgarian users see the English listing there; the app itself follows the phone's language.

Google Play supports Bulgarian. Paste these into Play Console → Grow → Store presence → Main store listing (Bulgarian as the default language, English as a translation).

Don't use chain names (Lidl, Kaufland…) as App Store keywords or in the app name: both stores reject other companies' trademarks there. Naming them in the description, as a fact, is fine.

## Google Play: Български (default)

**App name** (max 30): Avanta: умно пазаруване

**Short description** (max 80): Седмично меню по бюджет, списък за пазаруване и най-евтиният магазин наблизо.

**Full description** (max 4000):

Avanta прави седмично меню по вашия бюджет, сглобява списъка за пазаруване и показва в кой магазин наблизо всичко излиза най-евтино.

КАКВО ПРАВИ
• Меню за седмицата според бюджета, домакинството, уредите в кухнята, диетата и алергиите ви
• Списък за пазаруване, разделен по магазини, с маршрут до всеки
• Сравнение на цените в Lidl, Kaufland, BILLA, T MARKET и Fantastico във вашия град
• Промоции и до кога важат
• По-евтини заместители и спад на цените
• „Сготви от това, което имаш“
• Седмичен и месечен отчет за разходите

ЦЕНИТЕ
Големите вериги подават цените си всеки ден към Комисията за защита на потребителите. Avanta използва тези официални отворени данни (kolkostruva.bg). Цените на рафта може да се различават.

ПОВЕРИТЕЛНОСТ
Без регистрация, реклами и проследяване. Бюджетът, алергиите и списъкът ви остават само на телефона.

## Google Play: English

**App name**: Avanta: Smart Grocery Budget

**Short description**: Weekly meals on your budget, a shopping list and the cheapest store near you.

**Full description**: same as `description` in `store.config.json`.

## Both stores

- Category: Food & Drink (App Store secondary: Shopping)
- Privacy policy: https://github.com/Adrianky-code/avanta/blob/main/PRIVACY.md
- Contact email: ________________________ (required by both stores)
- Age rating: everyone / 4+ (no objectionable content)

## App Store privacy label ("App Privacy" in App Store Connect)

- Data collected: **Coarse location**, used for **App functionality**, **not linked** to the user, **not used for tracking**. (The rounded location sent to the store search service.)
- Nothing else: budget, diet, allergies, list and spending never leave the phone.

## Google Play Data safety

- Location → Approximate location: collected (sent to the store search service), not shared, processed ephemerally, required for finding stores (users can choose a town instead), for App functionality.
- Data is encrypted in transit: yes (HTTPS).
- Users can delete data: yes ("Start over" in Profile, or uninstall).
