# RuuPay

**Earn when you work. Pay when you buy.**

A demo payment app with a Rust server and a Next.js website. People pay each other, split bills and recharge phones, and every payment goes through exactly once, even when the server is killed in the middle of it.

![The home page of RuuPay](docs/ruupay.png)

**Try it: [ruupay.vercel.app](https://ruupay.vercel.app)**

*Play money only. RuuPay is a student project and is not connected with RuPay, UPI or any bank.*

## Start it

You need [Docker](https://docs.docker.com/get-docker/).

```
docker compose up --build
```

Open http://localhost:9000 and create two accounts in two different browsers to pay from one to the other.

## Put it online

[`vercel.json`](vercel.json) runs both parts in one Vercel project. Only the website is public, and the Rust server can be reached only from it.

1. Import this repository at [vercel.com/new](https://vercel.com/new).
2. Add a PostgreSQL database, for example Neon from the Storage page. It sets `DATABASE_URL` and `DATABASE_URL_UNPOOLED`.
3. Set `PORT` to `9080` and deploy again. The tables are created at the first start.

## What you can do

- **Pay** by QR code, Pay ID such as `asha@ruupay`, or name. Tap ₹50, ₹100, ₹200 and ₹500 notes to build an amount, or type it.
- **Ask for money or split a bill** among several people. Everyone sees their share at once and pays or declines it.
- **Recharge and pay bills** to eight invented companies.
- **See everything live:** balance, requests and notifications change on open pages without reloading.
- **Understand your money:** spending by month, payments per person, receipts, and a history to print or download.
- **Stay safe:** payment PIN, sign-in code, recovery code, a list of signed-in devices, and automatic sign-out.
- **Use it like an app:** install it on the home screen, in light or dark.

## What happens when something goes wrong

| Problem | What RuuPay does |
|---|---|
| Someone taps twice, or the connection breaks and they try again | Every payment has a key. The same key gets the first answer and never pays again. |
| The server is killed during a payment | Both balances, both history entries, the payment and the request are one database transaction. All of it is saved or nothing. |
| Many payments at the same moment | Wallets are locked in a fixed order, so balances stay exact without deadlocks. |
| Someone guesses a PIN or password | Five wrong tries pause it for 15 minutes. Tries are checked one after the other, so 100 guesses at once do not help. |
| Someone gets into an account | A payment still needs the PIN, and at most ₹1,00,000 a day can be paid. New sign-ins are reported, and other devices can be signed out. |
| Someone edits the history in the database | The database refuses it. If it is forced, the chain of fingerprints breaks, and the browser shows it. |

## How it is built

```
Browser ── Next.js website ── Rust server ── PostgreSQL
           keeps the login    axum, sqlx     LISTEN/NOTIFY
           in a safe cookie                  passes on live news
```

- `backend/src/payments.rs` moves the money, and `wallet.rs` keeps the ledger.
- `backend/src/live.rs` sends news to open pages. PostgreSQL announces them only when a payment is really saved.
- `backend/src/secrets.rs` hashes passwords and PINs with Argon2 and counts wrong tries.
- `frontend/src/app/api` is the only way from the browser to the server. Scripts cannot read the login, and other websites cannot use it.
- Amounts are whole paise, never decimal numbers, so nothing is rounded.

The pictures of the start page are taken from the running app with `docs/pictures.mjs`.

## Tests

`tests/api.mjs` sends payments from many people at once, kills the server during 60 payments and checks that each one was made once. `tests/website.mjs` uses the website like real people in several browsers, and checks on every page that text has enough contrast and that buttons are large enough for a finger ([rules.mjs](tests/rules.mjs)). Both run on every change, see [checks.yml](.github/workflows/checks.yml).

To run them yourself with [Rust](https://rustup.rs), Node.js 22, Chrome and an empty PostgreSQL database:

```
export DATABASE_URL=postgres://postgres:password@localhost:5432/ruupay
(cd backend && cargo build --release)
(cd frontend && npm ci && npm run build)
npm install --no-save playwright-core
node tests/api.mjs && node tests/website.mjs
```

## What a real payment app would still need

A bank or payment licence, identity checks, confirmed email addresses and phone numbers, fraud detection, and an independent security review.

The first version was built from Java microservices. It is in the branch [`java-version`](../../tree/java-version).
