// Uses the running website like a person would.
// ./start-all.sh && npm install --no-save playwright-core && node website-test.mjs
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const SITE = 'http://localhost:9000';
const run = Date.now().toString(36);

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
const problems = [];
page.on('pageerror', (error) => problems.push(error.message));

async function register(name) {
  await page.goto(`${SITE}/register`);
  await page.locator('input[name=username]').fill(`${name}-${run}`);
  await page.locator('input[name=email]').fill(`${name}-${run}@example.com`);
  await page.locator('input[name=fullName]').fill(name);
  await page.locator('input[name=password]').fill('password123');
  await page.locator('button[type=submit]').click();
  await page.waitForURL('**/dashboard');
}

try {
  await page.goto(SITE);
  await page.getByText('Registered Users').waitFor();
  await page.waitForFunction(() => document.querySelectorAll('.pv-badge-success').length === 5);
  console.log('ok  the home page shows all services as UP');

  await register('chitra');
  await page.evaluate(() => localStorage.clear());
  await register('dev');
  await page.getByText('25,000.00').first().waitFor();
  console.log('ok  two people register, each with 25,000');

  await page.goto(`${SITE}/transfer`);
  await page.getByPlaceholder(/user@payvault/).fill(`chitra-${run}`);
  await page.getByRole('button', { name: `@chitra-${run}` }).click();
  await page.locator('input[type=number]').fill('150.75');
  await page.locator('button[type=submit]').click();
  await page.getByText('Transaction Successful!').waitFor();
  await page.getByText('24,849.25').first().waitFor();
  console.log('ok  a payment to a suggested person');

  await page.goto(`${SITE}/ledger`);
  await page.getByRole('button', { name: 'Verify Hash' }).first().click();
  await page.getByText('VERIFIED', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Verify Hash' }).first().click();
  await page.waitForFunction(() => document.querySelectorAll('td .pv-badge .material-symbols-outlined').length === 2);
  assert.equal(await page.getByText('CHANGED', { exact: true }).count(), 0);
  console.log('ok  both ledger entries are verified');

  await page.goto(`${SITE}/wallet`);
  await page.getByText('24,849.25').first().waitFor();
  await page.goto(`${SITE}/profile`);
  await page.getByText(`dev-${run}@example.com`).first().waitFor();
  console.log('ok  wallet and profile');

  assert.deepEqual(problems, []);
  console.log('All checks passed.');
} catch (error) {
  console.log('Page:', page.url(), problems, (await page.locator('body').innerText()).slice(0, 900));
  throw error;
} finally {
  await browser.close();
}
