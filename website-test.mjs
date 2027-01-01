// Uses the running website like two people would, including a crash of wallet-service.
// ./start-all.sh && npm install --no-save playwright-core && node website-test.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { openSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const SITE = 'http://localhost:9000';
const run = Date.now().toString(36);
const problems = [];

const browser = await chromium.launch({ channel: 'chrome' });

/** Everyone has a browser of their own */
async function newPerson(name, viewport) {
  const page = await (await browser.newContext({ viewport })).newPage();
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto(`${SITE}/register`);
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Username').fill(`${name.split(' ')[0].toLowerCase()}-${run}`);
  await page.getByLabel('Email').fill(`${name.split(' ')[0].toLowerCase()}-${run}@example.com`);
  await page.getByLabel('Password', { exact: true }).fill('password123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL('**/dashboard');
  await page.getByText('Live', { exact: true }).waitFor();
  return page;
}

async function pay(page, person, amount) {
  await page.goto(`${SITE}/send`);
  await page.getByLabel('To', { exact: true }).fill(`${person.toLowerCase()}-${run}`);
  await page.getByRole('button', { name: `@${person.toLowerCase()}-${run}` }).click();
  await page.getByLabel('Amount').fill(amount);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Pay now' }).click();
}

const shows = (page, balance) => page.getByTestId('balance').filter({ hasText: balance }).waitFor();

let chitra, dev;
try {
  const visitor = await browser.newPage();
  await visitor.goto(SITE);
  await visitor.waitForFunction(() => [...document.querySelectorAll('dt')].filter((e) => e.textContent.endsWith('Up')).length === 3);
  await visitor.goto(`${SITE}/dashboard`);
  await visitor.waitForURL('**/login');
  console.log('ok  the start page shows all services, and the wallet needs a login');

  chitra = await newPerson('Chitra Nair', { width: 390, height: 844 });
  dev = await newPerson('Dev Patel', { width: 1280, height: 800 });
  await shows(chitra, '₹25,000.00');
  await shows(dev, '₹25,000.00');
  console.log('ok  two people register, each with 25,000');

  await pay(dev, 'Chitra', '150.75');
  await dev.getByText('₹150.75 sent').waitFor();
  // Chitra does nothing, her open page changes by itself
  await chitra.getByText('₹150.75 received').waitFor();
  await shows(chitra, '₹25,150.75');
  await chitra.getByText(`From dev-${run}`).waitFor();
  console.log('ok  a payment shows up on the other open page at once');

  process.kill(Number(readFileSync('.wallet.pid', 'utf8')), 'SIGKILL');
  await dev.getByRole('button', { name: 'Done' }).click();
  await dev.getByLabel('To', { exact: true }).fill(`chitra-${run}`);
  await dev.getByRole('button', { name: `@chitra-${run}` }).click();
  await dev.getByLabel('Amount').fill('100');
  await dev.getByRole('button', { name: 'Continue' }).click();
  await dev.getByRole('button', { name: 'Pay now' }).click();
  await dev.getByText('Your payment is saved').waitFor();
  const log = openSync('logs-wallet.log', 'a');
  const service = spawn('java', ['-Xmx256m', '-jar', 'wallet-service/target/wallet-service-1.0.0.jar'], { detached: true, stdio: ['ignore', log, log] });
  service.unref();
  writeFileSync('.wallet.pid', String(service.pid));
  await dev.getByText('₹100.00 sent').waitFor({ timeout: 120_000 });
  await shows(chitra, '₹25,250.75');
  console.log('ok  a payment made during a crash is finished by itself, on both pages');

  await dev.goto(`${SITE}/ledger`);
  await dev.getByText('All 3 entries are intact').waitFor();
  await dev.goto(`${SITE}/wallet`);
  await dev.getByLabel('Amount').fill('50');
  await dev.getByRole('button', { name: 'Add money' }).click();
  await shows(dev, '₹24,799.25');
  console.log('ok  the browser confirms the ledger, and money can be added');

  await dev.goto(`${SITE}/profile`);
  await dev.getByRole('button', { name: 'Set up a PIN' }).click();
  await dev.getByLabel('New PIN').fill('482913');
  await dev.getByRole('button', { name: 'Turn on' }).click();
  await dev.getByRole('button', { name: 'Change PIN' }).waitFor();
  await dev.getByRole('button', { name: 'Sign out' }).click();
  await dev.waitForURL('**/login');
  await dev.getByLabel('Email or username').fill(`dev-${run}`);
  await dev.getByLabel('Password', { exact: true }).fill('password123');
  await dev.getByRole('button', { name: 'Sign in' }).click();
  await dev.getByLabel('PIN').fill('482913');
  await dev.getByRole('button', { name: 'Continue' }).click();
  await shows(dev, '₹24,799.25');
  console.log('ok  signing in again with password and PIN');

  const [cookie] = (await dev.context().cookies()).filter((c) => c.name === 'rupeepay_session');
  assert.ok(cookie.httpOnly && cookie.sameSite === 'Strict');
  assert.equal(await dev.evaluate(() => document.cookie + JSON.stringify(localStorage)), '{}');
  const foreign = await fetch(`${SITE}/api/wallets/deposit`, {
    method: 'POST',
    headers: { Origin: 'https://example.com', Cookie: `rupeepay_session=${cookie.value}` },
    body: '{}',
  });
  assert.equal(foreign.status, 403);
  console.log('ok  scripts cannot read the login, and other websites cannot use it');

  assert.deepEqual(problems, []);
  console.log('All checks passed.');
} catch (error) {
  for (const page of [dev, chitra].filter(Boolean)) {
    console.log('Page:', page.url(), problems, (await page.locator('body').innerText()).slice(0, 700));
  }
  throw error;
} finally {
  await browser.close();
}
