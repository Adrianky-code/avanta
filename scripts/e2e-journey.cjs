/* eslint-disable */
// End-to-end check of the whole user journey in a browser, against a web build served with a copy of
// the price feed (see "Testing" in the README). Needs Playwright with Chromium installed.
//   AVANTA_URL=http://localhost:8095/index.html node scripts/e2e-journey.cjs
// Onboarding (budget, GPS town, stores, food), list, prices, meals, recipe, ticks, logging a shop,
// budget maths, restart, offline, damaged saved data and a refused location permission.
const os = require('node:os');
const { chromium } = require('playwright');
const URL = process.env.AVANTA_URL || 'http://localhost:8095/index.html';
const SHOTS = process.env.AVANTA_SHOTS || os.tmpdir();
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`); };

async function app(ctx, { offline = false } = {}) {
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text()) && errs.push('console: ' + m.text().slice(0, 200)));
  p.on('dialog', (d) => d.accept());
  await p.route((u) => !u.href.startsWith('http://localhost:'), (r) => r.abort());
  if (offline) await p.route('**/feed/**', (r) => r.abort());
  await p.goto(URL, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1500);
  return { p, errs };
}
const body = (p) => p.locator('body').innerText();
const button = (p, name) => p.getByRole('button', { name, exact: false }).filter({ visible: true }).last();
const tab = async (p, name) => { await p.getByText(name, { exact: true }).filter({ visible: true }).first().click(); await p.waitForTimeout(1200); };
const euro = (s) => Number(s.replace('€', '').replace(',', '.'));

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-US', geolocation: { latitude: 42.8792, longitude: 25.319 }, permissions: ['geolocation'] });
  let { p, errs } = await app(ctx);

  // 1–6: onboarding
  await button(p, 'Get started').click(); await p.waitForTimeout(500);
  const budget = p.getByLabel('Budget per week (€)');
  await budget.fill('12abc'); await p.waitForTimeout(200);
  check('budget: invalid text is refused with a message', /Enter an amount between/.test(await body(p)));
  await budget.fill('70'); await p.waitForTimeout(200);
  check('budget: valid amount clears the message', !/Enter an amount between/.test(await body(p)));
  await button(p, 'Continue').click(); await p.waitForTimeout(500);
  await button(p, 'Use my location').click(); await p.waitForTimeout(4000);
  check('location: town found from GPS', /Prices for\s*Габрово/.test(await body(p)), (await body(p)).match(/Prices for[^.]{0,30}/)?.[0]);
  check('location: nearby stores found', /supported stores? within/.test(await body(p)));
  await button(p, 'Continue').click(); await p.waitForTimeout(500);
  check('stores: chain list shown', /Lidl/.test(await body(p)) && /Kaufland/.test(await body(p)));
  await button(p, 'Continue').click(); await p.waitForTimeout(500); // kitchen
  await button(p, 'Continue').click(); await p.waitForTimeout(500); // food
  await p.getByText('Gluten', { exact: true }).filter({ visible: true }).first().click();
  await p.getByText('Vegetarian', { exact: true }).filter({ visible: true }).first().click();
  await p.waitForTimeout(300);
  await button(p, 'Continue').click(); await p.waitForTimeout(500); // priorities
  await button(p, 'Continue').click(); await p.waitForTimeout(500); // meals
  await button(p, 'Continue').click(); await p.waitForTimeout(500); // travel
  await button(p, 'Plan my week').click(); await p.waitForTimeout(4000);
  let text = await body(p);
  check('home: plan built after onboarding', /estimated shop/.test(text));
  const total = euro(text.match(/€(\d+\.\d\d)\s*estimated shop/)?.[1] ?? 'NaN');
  check('home: estimated shop within €70 budget', total > 0 && total <= 70, `€${total}`);
  await p.screenshot({ path: `${SHOTS}/e2e-home.png` });

  // 7–8: list and price comparison
  await tab(p, 'List');
  text = await body(p);
  check('list: shopping list shown with total', /Shopping list/.test(text) && /total €/.test(text));
  const meat = /chicken|pork|beef|minced|trout|fish fillet/i.test(text.replace(/Why aren’t some foods[\s\S]*/, ''));
  check('list: vegetarian list has no meat or fish', !meat);
  await tab(p, 'Prices');
  await p.getByLabel(/Search food/).fill('rice'); await p.waitForTimeout(600);
  check('prices: comparison finds rice at several chains', (await p.locator('text=/€\\d/').count()) >= 2);

  // 9: meals
  await tab(p, 'Meals');
  text = await body(p);
  check('meals: week of meals shown', /View recipe/.test(text) && /protein a day/.test(text));
  await p.getByText('View recipe').first().click(); await p.waitForTimeout(1000);
  check('recipe: steps shown', /Steps|Method|1\./.test(await body(p)));
  await p.goBack(); await p.waitForTimeout(800);

  // 10–12: tick items, log the shop, budget
  await tab(p, 'List');
  const boxes = p.getByRole('checkbox').filter({ visible: true });
  await boxes.nth(0).click(); await boxes.nth(1).click(); await p.waitForTimeout(400);
  check('list: two items ticked', /2\/\d+ in the basket/.test(await body(p)));
  await p.getByRole('button', { name: 'Log this shop' }).filter({ visible: true }).first().click(); await p.waitForTimeout(400);
  const receipt = p.getByLabel('Receipt total (€)');
  await receipt.fill('1.2.3'); await p.waitForTimeout(200);
  check('log shop: malformed amount refused', /Enter an amount between/.test(await body(p)));
  await receipt.fill('23,40'); await p.waitForTimeout(200);
  await button(p, 'Save').click(); await p.waitForTimeout(600);
  check('log shop: saved', /Logged €23\.40 to your budget/.test(await body(p)));
  await tab(p, 'Budget');
  text = await body(p);
  check('budget: logged shop counted', /€23\.40/.test(text));
  const left = text.match(/€(\d+\.\d\d)\s*left/);
  check('budget: remaining = 70 − 23.40', left && Math.abs(euro(left[1]) - 46.6) < 0.001, left?.[0]);
  await button(p, 'Add expense').click(); await p.waitForTimeout(300);
  await p.getByLabel('Amount paid (€)').fill('5'); await button(p, 'Save').click(); await p.waitForTimeout(500);
  text = await body(p);
  check('budget: manual expense adds up (€28.40 spent)', /€28\.40/.test(text));
  await p.screenshot({ path: `${SHOTS}/e2e-budget.png` });
  check('no page errors in the journey', errs.length === 0, errs.join(' | '));

  // 13–14: restart, everything still there
  await p.close();
  ({ p, errs } = await app(ctx));
  text = await body(p);
  check('restart: onboarding not shown again', /Your week/.test(text) && /estimated shop/.test(text));
  await tab(p, 'List');
  { const t = await body(p); check('restart: ticks kept', /2\/\d+ in the basket/.test(t), t.match(/\d+\/\d+ in the basket/)?.[0]); }
  await tab(p, 'Budget');
  check('restart: both expenses kept', /€28\.40/.test(await body(p)));
  await p.close();

  // offline: feed unreachable, app runs from the saved copy
  ({ p, errs } = await app(ctx, { offline: true }));
  text = await body(p);
  check('offline: plan still shown from saved prices', /estimated shop/.test(text) && /saved copy|offline snapshot/.test(text));
  check('offline: no page errors', errs.length === 0, errs.join(' | '));
  await p.close();

  // damaged storage: the app still opens and keeps what's valid
  ({ p } = await app(ctx));
  await p.evaluate(() => {
    const prof = JSON.parse(localStorage.getItem('avanta:profile:v1'));
    prof.household = 'lots'; prof.budget = { period: 'week', amount: 'x' };
    localStorage.setItem('avanta:profile:v1', JSON.stringify(prof));
    const pur = JSON.parse(localStorage.getItem('avanta:purchases:v1'));
    pur.push({ id: 'bad', date: 'nope', chain: 'lidl', amount: 'NaN' });
    localStorage.setItem('avanta:purchases:v1', JSON.stringify(pur));
    localStorage.setItem('avanta:checked', '{not json');
  });
  await p.close();
  ({ p, errs } = await app(ctx));
  text = await body(p);
  check('damaged storage: app opens on the plan', /estimated shop/.test(text));
  await tab(p, 'Budget');
  text = await body(p);
  check('damaged storage: valid expenses kept, damaged one ignored', /€28\.40/.test(text) && !/NaN/.test(text));
  await button(p, 'Add expense').click(); await p.waitForTimeout(300);
  await p.getByLabel('Amount paid (€)').fill('2'); await button(p, 'Save').click(); await p.waitForTimeout(600);
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('avanta:purchases:v1')));
  check('damaged storage: new expense saved, unreadable entry kept on disk', saved.length === 4 && saved.some((x) => x.id === 'bad'), `${saved.length} saved`);
  check('damaged storage: no page errors', errs.length === 0, errs.join(' | '));

  // start over: everything is deleted, and stays deleted after a restart
  await tab(p, 'Home');
  await p.getByRole('button', { name: 'Profile' }).filter({ visible: true }).first().click(); await p.waitForTimeout(800);
  await button(p, 'Start over').click(); await p.waitForTimeout(1500);
  check('start over: back to onboarding', /Get started/.test(await body(p)));
  const remaining = await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('avanta:')));
  check('start over: saved data removed', remaining.length === 0, remaining.join(', '));
  await p.close();
  ({ p, errs } = await app(ctx));
  check('start over: still onboarding after restart', /Get started/.test(await body(p)));
  await p.close();

  // location denied: the town can be picked by hand
  const denied = await b.newContext({ viewport: { width: 360, height: 740 }, locale: 'en-US' });
  ({ p, errs } = await app(denied));
  await button(p, 'Get started').click(); await p.waitForTimeout(300);
  await button(p, 'Continue').click(); await p.waitForTimeout(300);
  await button(p, 'Use my location').click(); await p.waitForTimeout(3000);
  text = await body(p);
  check('location denied: message and city picker shown', /Search city/.test(await p.content()) || /Search city/.test(text));
  await p.getByLabel(/Search city/).fill('Габ'); await p.waitForTimeout(300);
  await p.getByText('Габрово', { exact: true }).filter({ visible: true }).first().click(); await p.waitForTimeout(300);
  check('location denied: town picked by hand', /Prices for\s*Габрово/.test(await body(p)));
  check('location denied: Continue enabled', (await button(p, 'Continue').getAttribute('aria-disabled')) !== 'true');
  await p.screenshot({ path: `${SHOTS}/e2e-denied.png` });
  check('location denied: no page errors', errs.length === 0, errs.join(' | '));

  await b.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error('CRASH', e); process.exit(2); });
