// Uses the running website like two people would, including a crash of wallet-service.
// ./start-all.sh && npm install --no-save playwright-core && node website-test.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { openSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
  await page.getByLabel('Choose a payment PIN').fill('4821');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL('**/dashboard');
  await page.getByText('Live', { exact: true }).waitFor();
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

const payId = (name) => `${name}.${run}@ruupay`;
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

  await dev.goto(`${SITE}/send`);
  await payForm(dev, 'chitra', '0.75', [100, 50]);
  await enterPin(dev, '0000');
  await dev.getByText('Wrong payment PIN').waitFor();
  await enterPin(dev);
  await dev.getByText('₹150.75 sent').waitFor();
  // Chitra does nothing, her open page changes by itself
  await chitra.getByText('₹150.75 received').waitFor();
  await shows(chitra, '₹25,150.75');
  await chitra.getByRole('button', { name: /Dev Patel.*\+₹150\.75/ }).waitFor();
  console.log('ok  a wrong PIN is refused, and a payment shows up on the other open page at once');

  process.kill(Number(readFileSync('.wallet.pid', 'utf8')), 'SIGKILL');
  await dev.getByRole('button', { name: 'Done' }).click();
  await payForm(dev, 'chitra', '100');
  await enterPin(dev);
  await dev.getByText('Your payment is saved').waitFor();
  const log = openSync('logs-wallet.log', 'a');
  const service = spawn('java', ['-Xmx256m', '-jar', 'wallet-service/target/wallet-service-1.0.0.jar'], { detached: true, stdio: ['ignore', log, log] });
  service.unref();
  writeFileSync('.wallet.pid', String(service.pid));
  await dev.getByText('₹100.00 sent').waitFor({ timeout: 120_000 });
  await shows(chitra, '₹25,250.75');
  console.log('ok  a payment made during a crash is finished by itself, on both pages');

  // Chitra shows her code, and Dev scans a picture of it
  await chitra.goto(`${SITE}/scan?show=code`);
  await chitra.getByLabel('Ask for a fixed amount').fill('40');
  await chitra.getByText('Asks for ₹40.00').waitFor();
  const picture = join(tmpdir(), `code-${run}.png`);
  await chitra.getByTestId('qr').screenshot({ path: picture });
  await dev.goto(`${SITE}/scan`);
  await dev.locator('input[type=file]').setInputFiles(picture);
  await dev.waitForURL('**/send?*');
  await dev.getByText(payId('chitra')).waitFor();
  await dev.getByRole('button', { name: 'Continue' }).click();
  await enterPin(dev);
  await dev.getByText('₹40.00 sent').waitFor();
  console.log('ok  a QR code from one screen is scanned and paid on the other');

  await chitra.goto(`${SITE}/requests`);
  await chitra.getByLabel('From', { exact: true }).fill(payId('dev'));
  await chitra.getByRole('button', { name: payId('dev') }).click();
  await chitra.getByLabel('Amount').fill('25');
  await chitra.getByLabel('What is it for?').fill('Tea');
  await chitra.getByRole('button', { name: 'Ask for money' }).click();
  await dev.getByText('Chitra Nair asks for ₹25.00').waitFor();
  await dev.goto(`${SITE}/dashboard`);
  await dev.getByText('Someone asks for money').waitFor();
  await dev.getByRole('button', { name: 'Pay', exact: true }).click();
  await enterPin(dev);
  await dev.getByText('₹25.00 sent').waitFor();
  await chitra.getByText('Paid', { exact: true }).waitFor();
  console.log('ok  a money request arrives live and is paid');

  await dev.goto(`${SITE}/bills?kind=MOBILE`);
  await dev.getByLabel('Mobile number').fill('9876543210');
  await dev.getByRole('button', { name: '₹199' }).click();
  await dev.getByRole('button', { name: 'Continue' }).click();
  await enterPin(dev);
  await dev.getByText('₹199.00 sent').waitFor();
  console.log('ok  a mobile recharge is paid');

  await dev.goto(`${SITE}/ledger`);
  await dev.getByText('All 6 entries are intact').waitFor();
  await dev.goto(`${SITE}/wallet`);
  await dev.getByLabel('Amount').fill('50');
  await dev.getByRole('button', { name: 'Add money' }).click();
  await shows(dev, '₹24,535.25');
  console.log('ok  the browser confirms the ledger, and money can be added');

  await dev.goto(`${SITE}/profile`);
  await dev.getByRole('button', { name: 'Set up a code' }).click();
  await dev.getByLabel('New code').fill('482913');
  await dev.getByRole('button', { name: 'Turn on' }).click();
  await dev.getByRole('button', { name: 'Change code' }).waitFor();
  await dev.getByRole('button', { name: 'Sign out' }).click();
  await dev.waitForURL('**/login');
  await dev.getByLabel('Email or username').fill(`dev-${run}`);
  await dev.getByLabel('Password', { exact: true }).fill('password123');
  await dev.getByRole('button', { name: 'Sign in' }).click();
  await dev.getByLabel('Sign-in code').fill('482913');
  await dev.getByRole('button', { name: 'Continue' }).click();
  await shows(dev, '₹24,535.25');
  console.log('ok  signing in again with password and sign-in code');

  const [cookie] = (await dev.context().cookies()).filter((c) => c.name === 'ruupay_session');
  assert.ok(cookie.httpOnly && cookie.sameSite === 'Strict');
  assert.equal(await dev.evaluate(() => document.cookie + JSON.stringify(localStorage)), '{}');
  const foreign = await fetch(`${SITE}/api/wallets/deposit`, {
    method: 'POST',
    headers: { Origin: 'https://example.com', Cookie: `ruupay_session=${cookie.value}` },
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
