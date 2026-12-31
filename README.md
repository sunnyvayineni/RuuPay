# Fault-Tolerant Digital Payment App

PayVault is a demo digital wallet built from Spring Boot microservices. Users send money to each other, and a payment is neither lost nor paid twice when a service crashes in the middle. The money and the bank transfers are simulated.

## What happens when something fails

| Problem | What the app does |
|---|---|
| The user clicks twice, or the browser repeats a request | The idempotency key finds the first payment. It is not paid again. |
| `wallet-service` is down | The payment is saved as `PENDING` and finished when the service is back. |
| The answer from `wallet-service` gets lost | The request is repeated with the same reference. `wallet-service` pays each reference once. |
| Many payments at the same moment | Wallet rows are locked in a fixed order, so balances stay exact without deadlocks. |
| Someone edits the ledger in the database | The hash chain no longer matches, and the ledger check reports it. |

`e2e-test.mjs` tests these on the running app, except lost answers and ledger edits, which the Java tests cover. It stops `wallet-service` in the middle of a payment.

## Architecture

```
React website :9000
       |
API gateway :9080  <-- finds services through -->  Eureka :9761
       |
       |-- user-service :9081          accounts, login, 2-step PIN
       |-- wallet-service :9082        balances, ledger
       `-- transaction-service :9083   payments, retries
                    |
             PostgreSQL :5433 (one database per service)
```

Java 17, Spring Boot 3, Spring Cloud (Gateway, Eureka, OpenFeign), PostgreSQL 16, React 19 with Vite.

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

GitHub runs all of them on every push. For Postman, import `PayVault_API_Collection.json`. Each service also has API documentation at `/swagger-ui/index.html`.

## Security

- Passwords and PINs are stored as BCrypt hashes.
- Every service checks the signed login token (JWT). Users reach only their own wallet, ledger and payments.
- Calls between services carry their own short-lived token.
- With 2-step login, five wrong PINs lock the second step for 15 minutes.

To make an account an admin, run `UPDATE users SET role = 'ROLE_ADMIN' WHERE email = '...'` in `payvault_user_db` and sign in again.

## Limits

- `PENDING` payments are retried by one `transaction-service`. Several copies would need a shared lock.
- If `wallet-service` refuses a repeated request while the first one is still on its way, the payment could be marked `FAILED` although it is paid later. Recording refusals in `wallet-service` would close this gap.
- Wrong passwords are not limited.
- Existing tokens work until they expire after 24 hours, even if the account is deleted.
