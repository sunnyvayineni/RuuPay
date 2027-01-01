# RuuPay: Fault-Tolerant Digital Payment App

**Earn when you work. Pay when you buy.**

RuuPay is a demo digital wallet built from Spring Boot microservices. Users send money to each other, and a payment is neither lost nor paid twice when a service crashes in the middle. The money and the bank transfers are simulated.

![The home page of RuuPay](docs/ruupay.png)

*Play money only. RuuPay is a student project and is not connected with RuPay, UPI or any bank.*

## What you can do

- **Scan and pay:** show your QR code or scan one with the camera or from a picture. A code can ask for a fixed amount.
- **Pay by Pay ID**, such as `asha@ruupay`, or by name.
- **Lay down notes:** tap ₹50, ₹100, ₹200 and ₹500 notes to build an amount, or type it.
- **Ask for money:** the other person sees the request at once and pays or declines it.
- **Recharge and bills:** eight invented companies, paid through the same safe path as people.
- **Payments per person**, receipts to share, and a history that your browser checks for changes.
- **A 4-digit payment PIN** for every payment.

## What happens when something fails

| Problem | What the app does |
|---|---|
| The user clicks twice, or the browser repeats a request | The idempotency key finds the first payment. It is not paid again. |
| `wallet-service` is down | The payment is saved as `PENDING` and finished when the service is back. |
| The answer from `wallet-service` gets lost | The request is repeated with the same reference. `wallet-service` gives each reference one final answer, paid or refused, and keeps it in its database. |
| `wallet-service` is down while someone registers | Their wallet is created the first time it is needed. |
| Many payments at the same moment | Wallet rows are locked in a fixed order, so balances stay exact without deadlocks. |
| Someone edits the ledger in the database | The hash chain no longer matches, and the ledger check reports it. |

`e2e-test.mjs` tests these on the running app, except lost answers and ledger edits, which the Java tests cover. It stops `wallet-service` in the middle of a payment.

## Architecture

```
Next.js website :9000   keeps the login in a protected cookie
       |
API gateway :9080  <-- finds services through -->  Eureka :9761
       |
       |-- user-service :9081          accounts, login, 2-step PIN
       |-- wallet-service :9082        balances, ledger, live updates
       `-- transaction-service :9083   payments, retries
                    |
             PostgreSQL :5433 (one database per service)
```

Java 17, Spring Boot 3, Spring Cloud (Gateway, Eureka, OpenFeign), PostgreSQL 16, Next.js 16 with TypeScript, Tailwind CSS, Radix UI and TanStack Query.

## Money requests

A request can be paid from two phones at the same moment, or declined while it is being paid. All payments for one request share an idempotency key, so only one of them moves money, and the finished payment decides the state of the request. If a payment is refused, for example for lack of money, the next try gets a new key.

## Live updates

After every change of a balance, `wallet-service` sends an event to the open pages of its owner (server-sent events), and only after the change is committed. The page then loads the new data, so the person who gets paid sees it at once. If the connection breaks, the page reconnects and loads everything again, so a missed event does no harm.

## Run it

You need Docker, Java 17, Maven and Node 22.

```bash
./start-all.sh     # Windows: start-all.bat
./stop-all.sh      # Windows: stop-all.bat
```

Open http://localhost:9000 and create two accounts. Each one starts with ₹25,000 of play money.

The first start creates `.env` with a private `JWT_SECRET`. To run a service from an IDE, run the start script once first.

## Test it

```bash
mvn verify                             # Java tests, no database needed
./start-all.sh && node e2e-test.mjs    # the whole app, with a crash
npm install --no-save playwright-core && node website-test.mjs   # the website, needs Chrome
```

GitHub runs all of them on every push. For Postman, import `RuuPay_API_Collection.json`. Each service also has API documentation at `/swagger-ui/index.html`.

## Security

- Passwords and PINs are stored as BCrypt hashes.
- The website keeps the login token in an `HttpOnly`, `SameSite=Strict` cookie, where no script can read it. Requests from other websites are refused.
- Every service checks the signed login token (JWT). Users reach only their own wallet, ledger and payments.
- Calls between services carry their own short-lived token.
- `user-service` checks the payment PIN before money moves. The PIN is stored as a BCrypt hash, and changing it needs the password.
- Five wrong passwords or PINs pause the login of that account for 15 minutes.

To make an account an admin, run `UPDATE users SET role = 'ROLE_ADMIN' WHERE email = '...'` in `ruupay_user_db` and sign in again.

## Limits

- Live updates reach pages that are connected to the same `wallet-service`. Several copies would need to share their events, for example with PostgreSQL `LISTEN` and `NOTIFY`.
- Anyone who knows a person's email can pause that person's login with wrong passwords.
- Existing tokens work until they expire after 24 hours, even if the account is deleted.
