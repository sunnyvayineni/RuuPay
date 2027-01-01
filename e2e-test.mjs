// Tests the running app through the gateway, including a crash of wallet-service.
// ./start-all.sh && node e2e-test.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHmac } from 'node:crypto';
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
    body: { username: `${name}-${run}`, email: `${name}-${run}@example.com`, password: 'password123', fullName: name, paymentPin: '4821' },
  });
  assert.equal(status, 200, JSON.stringify(data));
  return data;
}

const wallet = async (user) => (await call('GET', `/api/wallets/user/${user.id}`, { user })).data;
const pay = (from, to, amount, idempotencyKey, pin = '4821') =>
  call('POST', '/api/transactions/transfer', {
    user: from,
    body: { senderUserId: from.id, recipientIdentifier: to.email, amount, idempotencyKey, pin },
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

await check('copies of one transfer all get the same answer', async () => {
  const secret = Buffer.from(readFileSync('.env', 'utf8').match(/^JWT_SECRET=(.+)$/m)[1], 'base64');
  const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${part({ alg: 'HS256' })}.${part({ sub: 'test', role: 'ROLE_SERVICE', iat: now, exp: now + 60 })}`;
  const token = `${unsigned}.${createHmac('sha256', secret).update(unsigned).digest('base64url')}`;
  const order = (transactionRef, amount) =>
    fetch('http://localhost:9082/api/wallets/transfer-internal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ senderUserId: chen.id, recipientUserId: bilal.id, amount, transactionRef }),
    }).then((r) => r.status);

  const chen = await register('chen');
  for (let round = 0; round < 5; round++) {
    // Too much money at first. A deposit arrives in the middle of ten copies.
    const before = (await wallet(chen)).balance;
    const copies = Array.from({ length: 10 }, () => order(`TXN-RACE${round}-${run}`, before + 50));
    const deposit = call('POST', '/api/wallets/deposit', { user: chen, body: { userId: chen.id, amount: 100 } });
    const answers = new Set(await Promise.all(copies));
    assert.equal((await deposit).status, 200);
    assert.equal(answers.size, 1, `different answers: ${[...answers]}`);
    const paid = answers.has(200);
    assert.ok(paid || answers.has(400), String([...answers]));
    assert.equal((await wallet(chen)).balance, paid ? 50 : before + 100);
    assert.equal(await order(`TXN-RACE${round}-${run}`, before + 50), paid ? 200 : 400);
    assert.equal((await wallet(chen)).balance, paid ? 50 : before + 100);
  }
});

await check('a payment needs the right PIN, and five wrong ones pause payments', async () => {
  const fara = await register('fara');
  const guesses = await Promise.all(Array.from({ length: 9 }, (_, i) => pay(fara, bilal, 1, `pin${i}-${run}`, '0000')));
  assert.deepEqual([...new Set(guesses.map((r) => r.status))], [400]);
  assert.equal(guesses.filter((r) => r.data.error === 'Wrong payment PIN').length, 5);
  const right = await pay(fara, bilal, 1, `pin-right-${run}`);
  assert.match(right.data.error, /Too many wrong attempts/);
  assert.equal((await wallet(fara)).balance, 25000);
});

await check('a money request is paid once', async () => {
  const [gita, hari] = [await register('gita'), await register('hari')];
  const requests = '/api/transactions/requests';
  const asked = await call('POST', requests, { user: gita, body: { payerIdentifier: `hari-${run}`, amount: 400, note: 'Tickets' } });
  assert.equal(asked.status, 200, JSON.stringify(asked.data));
  assert.equal((await call('POST', `${requests}/${asked.data.id}/pay`, { user: gita, body: { pin: '4821' } })).status, 400);
  await Promise.all([1, 2, 3, 4].map(() => call('POST', `${requests}/${asked.data.id}/pay`, { user: hari, body: { pin: '4821' } })));
  assert.equal((await wallet(hari)).balance, 24600);
  assert.equal((await wallet(gita)).balance, 25400);
  assert.equal((await call('GET', requests, { user: gita })).data[0].status, 'PAID');
});

await check('a bill is paid like any other payment', async () => {
  const indu = await register('indu');
  const biller = (await call('GET', '/api/users/billers', { user: indu })).data.find((b) => b.billerKind === 'ELECTRICITY');
  const body = { senderUserId: indu.id, recipientIdentifier: `${biller.payId}@ruupay`, amount: 842.5, description: 'Consumer 1234567', pin: '4821', idempotencyKey: `bill-${run}` };
  const { status, data } = await call('POST', '/api/transactions/transfer', { user: indu, body });
  assert.equal(status, 200, JSON.stringify(data));
  assert.equal(data.recipientName, biller.fullName);
  assert.equal((await wallet(indu)).balance, 24157.5);
});

await check('a repeated deposit counts once', async () => {
  const dipa = await register('dipa');
  const body = { userId: dipa.id, amount: 75, reference: `dep-${run}` };
  const results = await Promise.all([1, 2, 3].map(() => call('POST', '/api/wallets/deposit', { user: dipa, body })));
  assert.deepEqual(results.map((r) => r.status), [200, 200, 200]);
  assert.equal((await wallet(dipa)).balance, 25075);
});

await check('five wrong passwords pause the login', async () => {
  const eli = await register('eli');
  const login = (password) => call('POST', '/api/auth/login', { body: { usernameOrEmail: eli.email, password } });
  const guesses = await Promise.all(Array.from({ length: 12 }, () => login('wrong-one')));
  assert.equal(guesses.filter((r) => r.status === 400).length, 5);
  assert.equal(guesses.filter((r) => r.status === 429).length, 7);
  assert.equal((await login('password123')).status, 429);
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
