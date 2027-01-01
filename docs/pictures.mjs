// Takes the pictures of the start page and the README from the running app, with invented people.
// Start RuuPay with an empty database, then: npm install --no-save playwright-core && node docs/pictures.mjs
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const SITE = process.env.SITE ?? 'http://localhost:9000';
const file = (name) => fileURLToPath(new URL(name, import.meta.url));
const browser = await chromium.launch({ channel: 'chrome' });
let keys = 0;
const key = () => `picture-key-${Date.now()}-${++keys}`;

/** Everyone registers in a browser of their own */
const people = {};
for (const [name, fullName] of Object.entries({ asha: 'Asha Reddy', bilal: 'Bilal Khan', chitra: 'Chitra Nair', dev: 'Dev Patel', bindu: 'Bindu Rao', farhan: 'Farhan Ali', lakshmi: 'Lakshmi Iyer', tanvi: 'Tanvi Joshi' })) {
  const context = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, colorScheme: 'light' });
  const call = async (method, path, data) => {
    const answer = await context.request.fetch(`${SITE}/api/${path}`, { method, data });
    if (!answer.ok()) throw new Error(`${path}: ${await answer.text()}`);
    return answer.json();
  };
  await call('POST', 'auth/register', { fullName, payId: name, email: `${name}@example.com`, password: 'password123', paymentPin: '4821' });
  people[name] = { context, call, id: (await call('GET', 'me')).id };
}
const { asha, bilal, dev } = people;
const pay = (from, to, amount, note) => from.call('POST', 'payments', { to: to.id, amount, note, key: key(), pin: '4821' });
const billers = await asha.call('GET', 'billers');
const biller = (kind) => billers.find((b) => b.billerKind === kind);

await pay(asha, people.lakshmi, 350, 'Books');
await pay(people.tanvi, asha, 220, 'Movie ticket');
await pay(asha, people.bindu, 750, 'Birthday gift');
await pay(people.chitra, asha, 1200, 'Poster design');
await pay(asha, biller('ELECTRICITY'), 842.5, 'Electricity bill 1234567');
await pay(asha, dev, 180, 'Auto');
await pay(bilal, asha, 4500, 'Weekend work');
await pay(asha, biller('INTERNET'), 599, 'Internet bill 88991122');
await pay(people.farhan, asha, 65, 'Chai and samosa');
await pay(asha, biller('MOBILE'), 299, 'Recharge 9876543210');
await pay(asha, bilal, 310, 'Lunch');
await bilal.call('POST', 'requests', { shares: [{ person: asha.id, amount: 420 }], note: 'Cricket ground' });
await asha.call('POST', 'me/recovery-code', { password: 'password123' });
await asha.call('POST', 'notices/seen');

/** Spreads the payments over the last days, as if the app had been in use for a while */
const HOURS = [1.2, 3.7, 9.1, 26.4, 29.8, 51.3, 74.6, 77.2, 98.5, 123.1, 147.7, 171];
async function spread(context) {
  const { id } = await asha.call('GET', 'me');
  const time = (index) => new Date(Date.now() - (HOURS[index] ?? 200) * 3_600_000 - index * 61_000).toISOString();
  await context.route('**/api/{ledger,payments}', async (route) => {
    const list = await (await route.fetch()).json();
    list.forEach((item, index) => (item.createdAt = time(index)));
    if (route.request().url().endsWith('ledger')) {
      let previous = 'START';
      for (const e of list.toReversed()) {
        const paise = (amount) => Math.round(amount * 100);
        const text = [id, e.no, e.reference, e.kind, paise(e.amount), paise(e.balance), Date.parse(e.createdAt), previous, e.note ?? ''].join(':');
        previous = e.hash = createHash('sha256').update(text).digest('hex');
      }
    }
    await route.fulfill({ json: list });
  });
}
await spread(asha.context);
const page = await asha.context.newPage();
const picture = async (name) => {
  await page.waitForTimeout(600);
  await page.screenshot({ path: file(`${name}.png`) });
};
const open = async (path) => {
  await page.goto(SITE + path);
  await page.locator('[data-live=true]').waitFor({ state: 'attached' });
};
await open('/dashboard');
await page.getByText('Recent payments').waitFor();
await picture('home');
await open('/ledger');
await page.getByText('entries verified').waitFor();
await picture('history');
await open('/requests');
await page.getByText('Request or split a bill').scrollIntoViewIfNeeded();
for (const name of ['bilal', 'dev']) {
  await page.getByLabel('From', { exact: true }).fill(`${name}@ruupay`);
  await page.getByRole('button', { name: `${name}@ruupay` }).click();
}
await page.getByLabel('Amount').fill('1800');
await page.getByLabel('Note', { exact: true }).fill('Dinner on Saturday');
await page.evaluate(() => document.activeElement.blur());
await page.evaluate(() => scrollTo(0, [...document.querySelectorAll('h2')].find((h) => h.textContent === 'Request or split a bill').getBoundingClientRect().top + scrollY - 72));
await picture('split');
await open('/send?to=bilal&amount=250&note=Petrol');
await page.getByRole('button', { name: 'Continue' }).click();
await page.getByLabel('Payment PIN').fill('48');
await picture('pin');

const wide = await asha.context.browser().newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 2, storageState: await asha.context.storageState(), colorScheme: 'light' });
await spread(wide);
const large = await wide.newPage();
await large.goto(`${SITE}/dashboard`);
await large.getByText('Recent payments').waitFor();
await large.waitForTimeout(600);
await large.screenshot({ path: file('ruupay.png') });
await browser.close();
