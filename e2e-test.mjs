// Tests the running app through the gateway, including a crash of wallet-service.
// ./start-all.sh && node e2e-test.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { openSync, readFileSync, writeFileSync } from 'node:fs';

const GATEWAY = 'http://localhost:9080';
const run = Date.now().toString(36);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function call(method, path, { user, body } = {}) {
  const response = await fetch(GATEWAY + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(user && { Authorization: `Bearer ${user.token}` }) },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, data: text.startsWith('{') || text.startsWith('[') ? JSON.parse(text) : text };
}

async function register(name) {
  const { status, data } = await call('POST', '/api/auth/register', {
    body: { username: `${name}-${run}`, email: `${name}-${run}@example.com`, password: 'password123', fullName: name },
  });
  assert.equal(status, 200, JSON.stringify(data));
  return data;
}

const wallet = async (user) => (await call('GET', `/api/wallets/user/${user.id}`, { user })).data;
const pay = (from, to, amount, idempotencyKey) =>
  call('POST', '/api/transactions/transfer', {
    user: from,
    body: { senderUserId: from.id, recipientIdentifier: to.email, amount, idempotencyKey },
  });

async function check(name, test) {
  await test();
  console.log(`ok  ${name}`);
}

const asha = await register('asha');
const bilal = await register('bilal');

await check('a new account starts with 25000', async () => {
  assert.equal((await wallet(asha)).balance, 25000);
});

await check('a payment moves the money', async () => {
  const { status, data } = await pay(asha, bilal, 300.5, `one-${run}`);
  assert.equal(status, 200, JSON.stringify(data));
  assert.equal(data.status, 'COMPLETED');
  assert.equal((await wallet(asha)).balance, 24699.5);
  assert.equal((await wallet(bilal)).balance, 25300.5);
});

await check('the same key pays only once', async () => {
  assert.equal((await pay(asha, bilal, 300.5, `one-${run}`)).status, 200);
  assert.equal((await wallet(asha)).balance, 24699.5);
});

await check('20 payments at the same time stay exact', async () => {
  const results = await Promise.all(
    Array.from({ length: 20 }, (_, i) => (i % 2 ? pay(asha, bilal, 10, `a${i}-${run}`) : pay(bilal, asha, 10, `b${i}-${run}`)))
  );
  assert.deepEqual([...new Set(results.map((r) => r.status))], [200]);
  assert.equal((await wallet(asha)).balance, 24699.5);
});

await check('nobody pays more than they have', async () => {
  const { status, data } = await pay(asha, bilal, 999999, `big-${run}`);
  assert.equal(status, 400);
  assert.match(data.error, /Insufficient funds/);
});

await check("nobody uses another person's money", async () => {
  const steal = { senderUserId: bilal.id, recipientIdentifier: asha.email, amount: 1 };
  assert.equal((await call('POST', '/api/transactions/transfer', { body: steal })).status, 401);
  assert.equal((await call('POST', '/api/transactions/transfer', { user: asha, body: steal })).status, 403);
  assert.equal((await call('GET', `/api/wallets/user/${bilal.id}`, { user: asha })).status, 403);
  const rich = { user: asha, body: { balance: 1000000 } };
  assert.equal((await call('PUT', `/api/wallets/${(await wallet(asha)).id}`, rich)).status, 403);
});

await check('a payment made while wallet-service is down is finished later, once', async () => {
  process.kill(Number(readFileSync('.wallet.pid', 'utf8')), 'SIGKILL');
  await sleep(1000);
  const { status, data } = await pay(asha, bilal, 100, `down-${run}`);
  assert.equal(status, 202, JSON.stringify(data));
  assert.equal(data.status, 'PENDING');

  const log = openSync('logs-wallet.log', 'a');
  const service = spawn('java', ['-Xmx256m', '-jar', 'wallet-service/target/wallet-service-1.0.0.jar'], { detached: true, stdio: ['ignore', log, log] });
  service.unref();
  writeFileSync('.wallet.pid', String(service.pid));

  let state;
  for (let i = 0; i < 120 && state !== 'COMPLETED'; i++) {
    await sleep(1000);
    state = (await call('GET', `/api/transactions/${data.transactionRef}`, { user: asha })).data.status;
  }
  assert.equal(state, 'COMPLETED');
  let now;
  for (let i = 0; i < 60 && now?.balance === undefined; i++) {
    now = await wallet(asha); // the gateway needs a moment to find the new wallet-service
    if (now?.balance === undefined) await sleep(1000);
  }
  assert.equal(now.balance, 24599.5);
});

await check('the ledger is intact', async () => {
  for (const user of [asha, bilal]) {
    const { data } = await call('GET', `/api/ledger/verify/${(await wallet(user)).id}`, { user });
    assert.equal(data.verified, true, JSON.stringify(data));
  }
});

console.log('All checks passed.');
