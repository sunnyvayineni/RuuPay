// Starts the server, uses it like many people at once, and kills it in the middle of their payments.
// DATABASE_URL=postgres://... node tests/api.mjs   (after: cargo build --release)
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const SERVER = fileURLToPath(new URL('../backend/target/release/ruupay', import.meta.url));
const PORT = 9180;
const run = Date.now().toString(36);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

let server;
async function start() {
  server = spawn(SERVER, { env: { ...process.env, PORT }, stdio: 'inherit' });
  for (let i = 0; i < 100; i++) {
    if ((await call('GET', 'status').catch(() => null))?.status === 200) return;
    await sleep(50);
  }
  throw new Error('The server did not start');
}

async function call(method, path, { user, body, agent = 'Chrome Mac OS' } = {}) {
  const response = await fetch(`http://127.0.0.1:${PORT}/api/${path}`, {
    method,
    headers: { 'User-Agent': agent, ...(body && { 'Content-Type': 'application/json' }), ...(user && { Authorization: `Bearer ${user.token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, data: await response.json() };
}

/** Calls that must work */
async function ok(...args) {
  const { status, data } = await call(...args);
  assert.equal(status, 200, `${args[0]} ${args[1]}: ${JSON.stringify(data)}`);
  return data;
}

async function refused(reason, ...args) {
  const { status, data } = await call(...args);
  assert.equal(status, 400, JSON.stringify(data));
  assert.match(data.error, reason);
}

const password = 'correct horse';
async function join(name) {
  const payId = `${name}.${run}`;
  const { token } = await ok('POST', 'auth/register', { body: { fullName: `${name} test`, payId, email: `${payId}@example.com`, password, paymentPin: '4821' } });
  return { token, payId, id: (await ok('GET', 'me', { user: { token } })).id };
}

const balance = async (user) => (await ok('GET', 'wallet', { user })).balance;
let keys = 0;
const newKey = () => `key-${run}-${++keys}`;
const pay = (from, to, amount, { key = newKey(), pin = '4821', note } = {}) => call('POST', 'payments', { user: from, body: { to: to.id, amount, key, pin, note } });

async function checkLedger(user) {
  let previous = 'START';
  let sum = 0;
  for (const e of (await ok('GET', 'ledger', { user })).toReversed()) {
    sum += Math.round(e.amount * 100) * (e.kind === 'CREDIT' ? 1 : -1);
    assert.equal(sum, Math.round(e.balance * 100));
    const text = [user.id, e.no, e.reference, e.kind, Math.round(e.amount * 100), Math.round(e.balance * 100), Date.parse(e.createdAt), previous, e.note ?? ''].join(':');
    assert.equal(createHash('sha256').update(text).digest('hex'), e.hash, `entry ${e.no}`);
    previous = e.hash;
  }
  assert.equal(sum, Math.round((await balance(user)) * 100));
}

/** Collects what an open page would hear */
async function listen(user) {
  const stop = new AbortController();
  const response = await fetch(`http://127.0.0.1:${PORT}/api/events`, { headers: { Authorization: `Bearer ${user.token}` }, signal: stop.signal });
  const page = { text: '', close: () => stop.abort() };
  (async () => {
    for await (const part of response.body.pipeThrough(new TextDecoderStream())) page.text += part;
  })().catch(() => {});
  await until(() => page.text.includes('event: hello'));
  return page;
}

async function until(check) {
  for (let i = 0; i < 100; i++) {
    if (check()) return;
    await sleep(50);
  }
  throw new Error(`Waited too long for ${check}`);
}

async function check(name, test) {
  await test();
  console.log(`ok  ${name}`);
}

await start();
try {
  const [asha, bilal, chen] = await Promise.all(['asha', 'bilal', 'chen'].map(join));

  await check('a new account starts with 25,000', async () => assert.equal(await balance(asha), 25000));

  await check('a payment arrives at once on an open page, and only there', async () => {
    const [bilals, chens] = [await listen(bilal), await listen(chen)];
    const { status, data } = await pay(asha, bilal, 300.5, { note: 'Lunch: two dosas' });
    assert.equal(status, 200, JSON.stringify(data));
    assert.equal(data.recipientName, 'bilal test');
    await until(() => bilals.text.includes('"kind":"RECEIVED"'));
    assert.match(bilals.text, /"amount":300.5/);
    assert.doesNotMatch(chens.text, /notice/);
    bilals.close();
    chens.close();
    assert.deepEqual([await balance(asha), await balance(bilal)], [24699.5, 25300.5]);
    const [notice] = await ok('GET', 'notices', { user: bilal });
    assert.deepEqual([notice.kind, notice.name, notice.amount, notice.note, notice.unread], ['RECEIVED', 'asha test', 300.5, 'Lunch: two dosas', true]);
    await ok('POST', 'notices/seen', { user: bilal });
    assert.equal((await ok('GET', 'notices', { user: bilal }))[0].unread, false);
  });

  await check('the same key pays once, also at the same moment', async () => {
    const key = newKey();
    const copies = await Promise.all(Array.from({ length: 10 }, () => pay(asha, bilal, 99.5, { key })));
    assert.deepEqual([...new Set(copies.map((c) => c.status))], [200]);
    assert.equal(new Set(copies.map((c) => c.data.reference)).size, 1);
    assert.equal(await balance(asha), 24600);
    await refused(/other details/, 'POST', 'payments', { user: asha, body: { to: chen.id, amount: 99.5, key, pin: '4821' } });
  });

  await check('40 payments in both directions at the same time stay exact', async () => {
    const results = await Promise.all(Array.from({ length: 40 }, (_, i) => (i % 2 ? pay(asha, bilal, 10.1) : pay(bilal, asha, 10.1))));
    assert.deepEqual([...new Set(results.map((r) => r.status))], [200]);
    assert.equal(await balance(asha), 24600);
  });

  await check('nobody pays more than they have, themselves, or strange amounts', async () => {
    const key = newKey();
    const { status, data } = await pay(chen, bilal, 25000.01, { key });
    assert.equal(status, 400);
    assert.match(data.error, /enough money/);
    assert.equal((await pay(chen, bilal, 25000.01, { key })).status, 400);
    assert.equal((await pay(chen, chen, 5)).status, 400);
    for (const amount of [0, -5, 1.005, '5', null]) assert.equal((await pay(chen, bilal, amount)).status, 400);
    assert.equal(await balance(chen), 25000);
  });

  await check('the daily limit holds, also for payments at the same moment', async () => {
    const rich = await join('rich');
    for (let i = 0; i < 2; i++) await ok('POST', 'wallet/add', { user: rich, body: { amount: 100000, key: newKey() } });
    const results = await Promise.all(Array.from({ length: 6 }, () => pay(rich, chen, 30000)));
    assert.equal(results.filter((r) => r.status === 200).length, 3);
    assert.match(results.find((r) => r.status === 400).data.error, /limit is ₹1,00,000\. You can still pay ₹10,000 today/);
    const wallet = await ok('GET', 'wallet', { user: rich });
    assert.deepEqual([wallet.balance, wallet.paidToday, wallet.dailyLimit], [135000, 90000, 100000]);
  });

  await check('five wrong PINs pause payments, and guesses at the same moment do not slip past', async () => {
    const fara = await join('fara');
    const guesses = await Promise.all(Array.from({ length: 9 }, () => pay(fara, bilal, 1, { pin: '0000' })));
    assert.equal(guesses.filter((r) => r.status === 400).length, 5);
    assert.equal(guesses.filter((r) => r.status === 429).length, 4);
    const right = await pay(fara, bilal, 1);
    assert.equal(right.status, 429);
    assert.match(right.data.error, /Try again in 15 minutes/);
  });

  await check('five wrong passwords pause the login, for unknown accounts too', async () => {
    const eli = await join('eli');
    for (const login of [eli.payId, `nobody.${run}`]) {
      const guesses = await Promise.all(Array.from({ length: 8 }, () => call('POST', 'auth/login', { body: { login, password: 'wrong password' } })));
      assert.deepEqual(guesses.map((r) => r.status).sort(), [400, 400, 400, 400, 400, 429, 429, 429]);
    }
  });

  await check('a shared bill asks several people, and each pays once', async () => {
    const [gita, hari, indu] = await Promise.all(['gita', 'hari', 'indu'].map(join));
    const haris = await listen(hari);
    const asked = await ok('POST', 'requests', { user: gita, body: { shares: [{ person: hari.id, amount: 400 }, { person: indu.id, amount: 400 }], note: 'Tickets' } });
    await until(() => haris.text.includes('"kind":"REQUESTED"'));
    haris.close();
    const answer = (user, id) => call('POST', `requests/${id}/pay`, { user, body: { pin: '4821', key: newKey() } });
    assert.equal((await answer(gita, asked[0].id)).status, 404);
    assert.equal((await answer(indu, asked[0].id)).status, 404);
    assert.deepEqual((await Promise.all([1, 2, 3, 4].map(() => answer(hari, asked[0].id)))).map((r) => r.status), [200, 200, 200, 200]);
    await ok('DELETE', `requests/${asked[1].id}`, { user: indu });
    assert.equal((await answer(indu, asked[1].id)).status, 400);
    assert.deepEqual([await balance(gita), await balance(hari), await balance(indu)], [25400, 24600, 25000]);
    assert.deepEqual((await ok('GET', 'requests', { user: gita })).map((r) => r.status), ['DECLINED', 'PAID']);
    // One wrong person, and nobody is asked
    assert.equal((await call('POST', 'requests', { user: gita, body: { shares: [{ person: hari.id, amount: 1 }, { person: gita.id, amount: 1 }] } })).status, 400);
    assert.equal((await ok('GET', 'requests', { user: gita })).length, 2);
  });

  await check('a request without enough money stays open', async () => {
    const jaya = await join('jaya');
    const [asked] = await ok('POST', 'requests', { user: chen, body: { shares: [{ person: jaya.id, amount: 25100 }] } });
    const answer = () => call('POST', `requests/${asked.id}/pay`, { user: jaya, body: { pin: '4821', key: newKey() } });
    assert.equal((await answer()).status, 400);
    await ok('POST', 'wallet/add', { user: jaya, body: { amount: 500, key: newKey() } });
    assert.equal((await answer()).status, 200);
    assert.equal(await balance(jaya), 400);
  });

  await check('a bill is paid to a company', async () => {
    const biller = (await ok('GET', 'billers', { user: chen })).find((b) => b.billerKind === 'ELECTRICITY');
    const before = await balance(chen);
    assert.equal((await pay(chen, biller, 842.5, { note: 'Consumer 1234567' })).data.recipientName, biller.fullName);
    assert.equal(await balance(chen), before - 842.5);
    assert.equal((await call('POST', 'auth/login', { body: { login: biller.payId, password: '!' } })).status, 400);
  });

  await check('money is added once per key, and not more than there is comes out', async () => {
    const dipa = await join('dipa');
    const body = { amount: 75, key: newKey() };
    await Promise.all([1, 2, 3].map(() => ok('POST', 'wallet/add', { user: dipa, body })));
    assert.equal(await balance(dipa), 25075);
    await refused(/enough money/, 'POST', 'wallet/withdraw', { user: dipa, body: { amount: 25076, key: newKey() } });
    await ok('POST', 'wallet/withdraw', { user: dipa, body: { amount: 75, key: newKey() } });
    assert.equal(await balance(dipa), 25000);
  });

  await check('signing in with a code, and ending the login on other devices', async () => {
    const kiran = await join('kiran');
    await refused(/Wrong password/, 'PUT', 'me/code', { user: kiran, body: { password: 'wrong password', code: '482913' } });
    await ok('PUT', 'me/code', { user: kiran, body: { password, code: '482913' } });
    const { challenge, token } = await ok('POST', 'auth/login', { body: { login: `${kiran.payId}@ruupay`, password } });
    assert.equal(token, undefined);
    assert.equal((await call('GET', 'me', { user: { token: challenge } })).status, 401);
    await refused(/Wrong code/, 'POST', 'auth/code', { body: { challenge, code: '000000' } });
    const phone = await ok('POST', 'auth/code', { body: { challenge, code: '482913' }, agent: 'iPhone Safari' });
    assert.equal((await call('POST', 'auth/code', { body: { challenge, code: '482913' } })).status, 400);
    assert.deepEqual((await ok('GET', 'me/sessions', { user: kiran })).map((s) => [s.device, s.current]), [['Chrome on Mac', true], ['Safari on iPhone', false]]);
    assert.equal((await ok('GET', 'notices', { user: kiran }))[0].name, 'Safari on iPhone');
    await ok('DELETE', 'me/other-sessions', { user: kiran });
    assert.equal((await call('GET', 'me', { user: phone })).status, 401);
    await ok('POST', 'auth/logout', { user: kiran });
    assert.equal((await call('GET', 'wallet', { user: kiran })).status, 401);
  });

  await check('a recovery code replaces a forgotten password, once', async () => {
    const lata = await join('lata');
    const { code } = await ok('POST', 'me/recovery-code', { user: lata, body: { password } });
    const recover = (given, newPassword) => call('POST', 'auth/recover', { body: { login: lata.payId, code: given, newPassword } });
    assert.equal((await recover('AAAA-BBBB-CCCC-DDDD', 'another password')).status, 400);
    assert.equal((await recover(code.toLowerCase().replaceAll('-', ' '), 'another password')).status, 200);
    assert.equal((await recover(code, 'a third password')).status, 400);
    assert.equal((await call('GET', 'me', { user: lata })).status, 401);
    await refused(/^Wrong Pay ID, email or password/, 'POST', 'auth/login', { body: { login: lata.payId, password } });
    await ok('POST', 'auth/login', { body: { login: lata.payId, password: 'another password' } });
  });

  await check('registration refuses weak PINs and names that are taken', async () => {
    const body = { fullName: 'Mona', payId: `mona.${run}`, email: `mona.${run}@example.com`, password, paymentPin: '4821' };
    const register = (change) => ({ body: { ...body, ...change } });
    await refused(/too easy/, 'POST', 'auth/register', register({ paymentPin: '1234' }));
    await refused(/8 characters/, 'POST', 'auth/register', register({ password: 'short' }));
    await refused(/for your Pay ID/, 'POST', 'auth/register', register({ payId: 'a b' }));
    await refused(/is taken/, 'POST', 'auth/register', register({ payId: asha.payId.toUpperCase() }));
    await refused(/already has an account/, 'POST', 'auth/register', register({ email: `${asha.payId}@EXAMPLE.com` }));
  });

  await check('strangers see a name and a Pay ID, and nothing else', async () => {
    const people = await ok('GET', `people?query=${bilal.payId}%40ruupay`, { user: asha });
    assert.deepEqual(people, [{ id: bilal.id, fullName: 'bilal test', payId: bilal.payId }]);
    assert.deepEqual(await ok('GET', 'people?query=%25%25%25', { user: asha }), []);
    for (const path of ['me', 'wallet', 'ledger', 'payments', 'requests', 'notices', 'events', `people/${bilal.id}`]) assert.equal((await call('GET', path)).status, 401, path);
  });

  await check('the server is killed during 60 payments, and after trying again each one is made exactly once', async () => {
    const people = await Promise.all(['nila', 'omar', 'priya', 'quinn'].map(join));
    const orders = Array.from({ length: 60 }, (_, i) => ({ from: people[i % 4], to: people[(i + 1 + (i % 3)) % 4], amount: 100 + i, key: newKey() }));
    const send = ({ from, to, amount, key }) => pay(from, to, amount, { key }).then((r) => r.status, () => 'no answer');
    const first = orders.map(send);
    await Promise.any(first); // the first is through, the others are on their way
    server.kill('SIGKILL');
    const answers = await Promise.all(first);
    assert.ok(answers.includes('no answer'), 'the server was not killed in the middle');
    await start();
    const again = await Promise.all(orders.map(send));
    assert.deepEqual([...new Set(again)], [200]);
    const expected = people.map((p) => 25000 + orders.reduce((sum, o) => sum + (o.to === p ? o.amount : 0) - (o.from === p ? o.amount : 0), 0));
    assert.deepEqual(await Promise.all(people.map(balance)), expected);
    await Promise.all(people.map(checkLedger));
    console.log(`    ${answers.filter((a) => a === 200).length} were answered before the crash, ${answers.filter((a) => a !== 200).length} were not`);
  });

  await check('every ledger is intact and explains its balance', () => Promise.all([asha, bilal, chen].map(checkLedger)));

  await check('the server stops cleanly while pages are open', async () => {
    await listen(asha);
    server.kill('SIGTERM');
    await new Promise((done) => server.once('exit', done));
  });
  console.log('All checks passed.');
} finally {
  server.kill('SIGKILL');
}
