// Uses the website like two people would, and kills the server while one of them pays.
// DATABASE_URL=postgres://... node tests/website.mjs   (after building both, and: npm install playwright-core)
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { brokenRules } from './rules.mjs';

const path = (name) => fileURLToPath(new URL(`../${name}`, import.meta.url));
const SITE = 'http://localhost:9200';
const run = Date.now().toString(36);
const problems = [];

let server;
const startServer = () => (server = spawn(path('backend/target/release/ruupay'), { env: { ...process.env, PORT: 9280 }, stdio: 'inherit' }));
startServer();
const website = spawn(process.execPath, [path('frontend/node_modules/next/dist/bin/next'), 'start', '-p', '9200'], {
  cwd: path('frontend'),
  env: { ...process.env, BACKEND_URL: 'http://127.0.0.1:9280' },
  stdio: 'ignore', // it complains loudly about the crash below,
});
for (let i = 0; (await fetch(`${SITE}/api/status`).catch(() => null))?.status !== 200; i++) {
  assert.ok(i < 100, 'The app did not start');
  await new Promise((done) => setTimeout(done, 200));
}

const browser = await chromium.launch({ channel: 'chrome' });
const payId = (name) => `${name}.${run}@ruupay`;
const shows = (page, balance) => page.getByTestId('balance').filter({ hasText: balance }).waitFor();

/** The open page hears news from the server */
const connected = (page) => page.locator('[data-live=true]').waitFor({ state: 'attached' });

/** Everyone has a browser of their own */
async function newPerson(name, options) {
  const page = await (await browser.newContext(options)).newPage();
  page.setDefaultTimeout(15_000);
  page.on('pageerror', (error) => problems.push(error.message));
  const short = `${name.split(' ')[0].toLowerCase()}.${run}`;
  await page.goto(`${SITE}/register`);
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Pay ID').fill(short);
  await page.getByLabel('Email').fill(`${short}@example.com`);
  await page.getByLabel('Password', { exact: true }).fill('correct horse');
  await page.getByLabel('Set a 4-digit payment PIN').fill('4821');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL('**/dashboard');
  await connected(page);
  return page;
}

/** Chooses the person, types the amount and lays down notes */
async function payForm(page, person, amount, notes = []) {
  await page.getByLabel('To', { exact: true }).fill(payId(person));
  await page.getByRole('button', { name: payId(person) }).click();
  await page.getByLabel('Amount').fill(amount);
  for (const note of notes) await page.getByRole('button', { name: `Add ₹${note}`, exact: true }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
}

async function enterPin(page, pin = '4821') {
  await page.getByLabel('Payment PIN').fill(pin);
  await page.getByRole('button', { name: /^(Pay ₹|Try again)/ }).click();
}

let chitra, dev;
try {
  const visitor = await browser.newPage();
  await visitor.goto(SITE);
  await visitor.getByText('payments so far').waitFor();
  await visitor.goto(`${SITE}/dashboard`);
  await visitor.waitForURL('**/login');
  console.log('ok  the start page shows that the server is up, and the wallet needs a login');

  chitra = await newPerson('Chitra Nair', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  dev = await newPerson('Dev Patel', { viewport: { width: 1280, height: 800 } });
  await shows(chitra, '₹25,000.00');
  await shows(dev, '₹25,000.00');
  console.log('ok  two people register, each with 25,000');

  await dev.goto(`${SITE}/send`);
  await payForm(dev, 'chitra', '0.75', [100, 50]);
  await enterPin(dev, '0000');
  await dev.getByText('Wrong payment PIN').waitFor();
  await enterPin(dev);
  await dev.getByText('₹150.75 sent').waitFor();
  // Chitra does nothing, her open page changes by itself
  await chitra.getByText('₹150.75 received from Dev Patel').waitFor();
  await shows(chitra, '₹25,150.75');
  await chitra.getByRole('button', { name: /Dev Patel.*\+₹150\.75/ }).waitFor();
  await chitra.getByRole('link', { name: 'Notifications, 1 new' }).click();
  await chitra.getByRole('link', { name: '₹150.75 received from Dev Patel' }).waitFor();
  await chitra.getByRole('link', { name: 'Notifications', exact: true }).waitFor();
  console.log('ok  a wrong PIN is refused, and a payment shows up on the other open page at once');

  await dev.getByRole('button', { name: 'Done' }).click();
  await payForm(dev, 'chitra', '100');
  server.kill('SIGKILL');
  await enterPin(dev);
  await dev.getByText('won’t be charged twice').waitFor();
  startServer();
  await dev.waitForTimeout(1500);
  await dev.getByRole('button', { name: 'Try again' }).click();
  await dev.getByText('₹100 sent').waitFor();
  await chitra.goto(`${SITE}/dashboard`);
  await shows(chitra, '₹25,250.75');
  console.log('ok  a payment during a crash can be tried again safely');

  // Chitra shows her code, and Dev scans a picture of it
  await chitra.goto(`${SITE}/scan?show=code`);
  await chitra.getByLabel('Set an amount').fill('40');
  await chitra.getByText('Requesting ₹40').waitFor();
  const picture = join(tmpdir(), `code-${run}.png`);
  await chitra.getByTestId('qr').screenshot({ path: picture });
  await dev.goto(`${SITE}/scan`);
  await dev.locator('input[type=file]').setInputFiles(picture);
  await dev.waitForURL('**/send?*');
  await dev.getByText(payId('chitra')).waitFor();
  await dev.getByRole('button', { name: 'Continue' }).click();
  await enterPin(dev);
  await dev.getByText('₹40 sent').waitFor();
  console.log('ok  a QR code from one screen is scanned and paid on the other');

  const esha = await newPerson('Esha Iyer', { viewport: { width: 1280, height: 800 }, colorScheme: 'dark' });
  await chitra.goto(`${SITE}/requests`);
  for (const name of ['dev', 'esha']) {
    await chitra.getByLabel('From', { exact: true }).fill(payId(name));
    await chitra.getByRole('button', { name: payId(name) }).click();
  }
  await chitra.getByLabel('Amount').fill('100');
  await chitra.getByText('₹33.33').first().waitFor();
  await chitra.getByLabel('Note', { exact: true }).fill('Tea');
  await chitra.getByRole('button', { name: 'Request from 2 people' }).click();
  await dev.getByText('Chitra Nair requested ₹33.33').waitFor();
  await esha.getByText('Chitra Nair requested ₹33.33').waitFor();
  await esha.getByRole('button', { name: 'Decline' }).click();
  await esha.getByText('Decline this request?').waitFor();
  await esha.getByRole('button', { name: 'Decline' }).click();
  await chitra.getByText('Esha Iyer declined your request for ₹33.33').waitFor();
  await dev.goto(`${SITE}/dashboard`);
  await dev.getByText('Requests for you').waitFor();
  await dev.getByRole('button', { name: 'Pay', exact: true }).click();
  await enterPin(dev);
  await dev.getByText('₹33.33 sent').waitFor();
  await chitra.getByText('Paid', { exact: true }).waitFor();
  assert.equal(await esha.evaluate(() => document.documentElement.dataset.theme), 'dark');
  console.log('ok  a bill is split: one share is paid and one is declined, live on all three pages');

  await dev.goto(`${SITE}/bills?kind=MOBILE`);
  await dev.getByLabel('Mobile number').fill('9876543210');
  await dev.getByRole('button', { name: '₹199' }).click();
  await dev.getByRole('button', { name: 'Continue' }).click();
  await enterPin(dev);
  await dev.getByText('₹199 sent').waitFor();
  console.log('ok  a mobile recharge is paid');

  await dev.goto(`${SITE}/ledger`);
  await dev.getByText('All 6 entries verified').waitFor();
  await dev.goto(`${SITE}/wallet`);
  await dev.getByText('₹99,477 left of today').waitFor(); // 150.75 + 100 + 40 + 33.33 + 199 are paid
  await dev.getByLabel('Amount').fill('50');
  await dev.getByRole('button', { name: 'Add money' }).click();
  await shows(dev, '₹24,526.92');
  console.log('ok  the browser confirms the ledger, the limit is shown, and money can be added');

  const pages = [
    '',
    'login',
    'register',
    'recover',
    'dashboard',
    'send',
    'scan',
    'scan?show=code',
    'requests',
    'bills',
    'wallet',
    'ledger',
    'profile',
    'notices',
  ];
  for (const colorScheme of ['light', 'dark']) {
    const look = await chitra.context().newPage();
    await look.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    for (const name of pages) {
      await look.goto(`${SITE}/${name}`);
      await look.waitForLoadState('networkidle', { timeout: 2000 }).catch(() => {}); // the live connection stays open
      assert.deepEqual(await look.evaluate(brokenRules), [], `/${name} in the ${colorScheme}`);
    }
    await look.close();
  }
  console.log('ok  on a phone, every page is easy to read and to tap, in light and dark');

  await dev.goto(`${SITE}/profile`);
  await dev.getByRole('button', { name: /^Recovery code/ }).click();
  await dev.getByLabel('Your password').fill('correct horse');
  await dev.getByRole('button', { name: 'Show my code' }).click();
  const recoveryCode = (await dev.getByTestId('recovery-code').innerText()).trim();
  await dev.getByRole('button', { name: 'I saved it' }).click();
  await dev.getByRole('button', { name: /^Sign-in code/ }).click();
  await dev.getByLabel('New code').fill('482913');
  await dev.getByLabel('Your password').fill('correct horse');
  await dev.getByRole('button', { name: 'Turn on' }).click();
  await dev.getByRole('button', { name: /^Sign-in code.*On$/ }).waitFor();
  await dev.getByRole('button', { name: 'Sign out', exact: true }).click();
  await dev.waitForURL('**/login');
  await dev.getByLabel('Email or Pay ID').fill(payId('dev'));
  await dev.getByLabel('Password', { exact: true }).fill('correct horse');
  await dev.getByRole('button', { name: 'Sign in' }).click();
  await dev.getByLabel('Sign-in code').fill('482913');
  await dev.getByRole('button', { name: 'Continue' }).click();
  await shows(dev, '₹24,526.92');
  console.log('ok  signing in again with password and sign-in code');

  const [cookie] = (await dev.context().cookies()).filter((c) => c.name === 'ruupay_session');
  assert.ok(cookie.httpOnly && cookie.sameSite === 'Strict');
  assert.equal(await dev.evaluate(() => document.cookie + JSON.stringify(localStorage)), '{}');
  const foreign = await fetch(`${SITE}/api/wallet/add`, {
    method: 'POST',
    headers: { Origin: 'https://example.com', Cookie: `ruupay_session=${cookie.value}` },
    body: '{}',
  });
  assert.equal(foreign.status, 403);
  console.log('ok  scripts cannot read the login, and other websites cannot use it');

  await visitor.goto(`${SITE}/recover`);
  await visitor.getByLabel('Email or Pay ID').fill(payId('dev'));
  await visitor.getByLabel('Recovery code').fill(recoveryCode);
  await visitor.getByLabel('New password').fill('battery staple');
  await visitor.getByRole('button', { name: 'Save password' }).click();
  await visitor.getByText('Password changed').waitFor();
  await dev.waitForURL('**/login'); // the old login ended, and the open page notices by itself
  console.log('ok  a forgotten password is replaced with the recovery code');

  const page = await esha.context().newPage();
  await page.clock.install();
  await page.goto(`${SITE}/dashboard`);
  await connected(page);
  await esha.close();
  await page.clock.runFor(29.5 * 60_000);
  await page.getByText('Still there?').waitFor();
  await page.getByRole('button', { name: 'Stay signed in' }).click();
  await page.clock.runFor(29 * 60_000);
  assert.ok(page.url().endsWith('/dashboard'));
  await page.clock.runFor(2 * 60_000);
  await page.getByText('We signed you out after 30 minutes').waitFor();
  console.log('ok  a page that nobody uses signs out by itself');

  assert.deepEqual(problems, []);
  console.log('All checks passed.');
} catch (error) {
  for (const page of [dev, chitra].filter(Boolean)) {
    console.log('Page:', page.url(), problems, (await page.locator('body').innerText()).slice(0, 900));
  }
  throw error;
} finally {
  await browser.close();
  website.kill();
  server.kill();
}
