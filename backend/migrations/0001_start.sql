-- All amounts are whole paise, so no payment is ever rounded.

CREATE TABLE users (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    pay_id          TEXT NOT NULL UNIQUE,          -- "asha" in asha@ruupay
    email           TEXT NOT NULL UNIQUE,
    full_name       TEXT NOT NULL,
    phone           TEXT,
    password_hash   TEXT NOT NULL,
    pin_hash        TEXT NOT NULL,                 -- the 4 digits for every payment
    code_hash       TEXT,                          -- the 6 digits for signing in, if turned on
    recovery_hash   TEXT,                          -- opens the account when the password is forgotten
    biller_kind     TEXT,                          -- only for companies, such as MOBILE or WATER
    notices_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Only hashes of the tokens are kept, so a copy of this table opens no account.
CREATE TABLE sessions (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    token_hash   TEXT NOT NULL UNIQUE,
    user_id      BIGINT NOT NULL REFERENCES users ON DELETE CASCADE,
    half_done    BOOLEAN NOT NULL,                 -- the password was right, the sign-in code is missing
    device       TEXT NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_used_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ON sessions (user_id);

-- Counts wrong passwords, PINs and codes
CREATE TABLE attempts (
    key   TEXT PRIMARY KEY,
    wrong INT NOT NULL,
    until TIMESTAMPTZ NOT NULL
);

CREATE TABLE wallets (
    user_id   BIGINT PRIMARY KEY REFERENCES users,
    balance   BIGINT NOT NULL CHECK (balance >= 0),
    last_no   BIGINT NOT NULL DEFAULT 0,           -- the newest ledger entry of this wallet
    last_hash TEXT NOT NULL DEFAULT 'START'
);

CREATE TABLE payments (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reference      TEXT NOT NULL UNIQUE,
    sender_id      BIGINT NOT NULL REFERENCES users,
    sender_name    TEXT NOT NULL,
    recipient_id   BIGINT NOT NULL REFERENCES users,
    recipient_name TEXT NOT NULL,
    amount         BIGINT NOT NULL CHECK (amount > 0),
    note           TEXT,
    status         TEXT NOT NULL CHECK (status IN ('COMPLETED', 'FAILED')),
    failure_reason TEXT,
    key            TEXT NOT NULL,                  -- the same key is the same payment
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (sender_id <> recipient_id),
    UNIQUE (sender_id, key)
);
CREATE INDEX ON payments (sender_id, created_at);
CREATE INDEX ON payments (recipient_id, created_at);

CREATE TABLE ledger (
    user_id    BIGINT NOT NULL REFERENCES wallets,
    no         BIGINT NOT NULL,                    -- 1, 2, 3 and so on for every wallet
    reference  TEXT NOT NULL,
    kind       TEXT NOT NULL CHECK (kind IN ('CREDIT', 'DEBIT')),
    amount     BIGINT NOT NULL CHECK (amount > 0),
    balance    BIGINT NOT NULL,                    -- after this entry
    note       TEXT,
    hash       TEXT NOT NULL,                      -- contains the hash of the entry before
    created_at TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (user_id, no),
    UNIQUE (user_id, reference)
);

-- History is only ever added to
CREATE FUNCTION refuse_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Entries of % cannot be changed or deleted', TG_TABLE_NAME;
END $$;
CREATE TRIGGER ledger_is_final BEFORE UPDATE OR DELETE OR TRUNCATE ON ledger
    FOR EACH STATEMENT EXECUTE FUNCTION refuse_change();

CREATE TABLE requests (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    requester_id   BIGINT NOT NULL REFERENCES users,
    requester_name TEXT NOT NULL,
    payer_id       BIGINT NOT NULL REFERENCES users,
    payer_name     TEXT NOT NULL,
    amount         BIGINT NOT NULL CHECK (amount > 0),
    note           TEXT,
    status         TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'PAID', 'DECLINED', 'CANCELLED')),
    payment_id     BIGINT REFERENCES payments,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (requester_id <> payer_id)
);
CREATE INDEX ON requests (requester_id, id);
CREATE INDEX ON requests (payer_id, id);

CREATE TABLE notices (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id    BIGINT NOT NULL REFERENCES users ON DELETE CASCADE,
    kind       TEXT NOT NULL,
    name       TEXT NOT NULL,                      -- a person or a device
    amount     BIGINT,
    note       TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ON notices (user_id, id);

-- Invented companies for recharges and bills. Nothing matches '!', so nobody can sign in to them.
WITH billers AS (
    INSERT INTO users (pay_id, email, full_name, password_hash, pin_hash, biller_kind)
    SELECT replace(lower(name), ' ', '.'), replace(lower(name), ' ', '.') || '@billers.invalid', name, '!', '!', kind
    FROM (VALUES
        ('MOBILE', 'Tara Mobile'), ('MOBILE', 'Nila Telecom'),
        ('ELECTRICITY', 'Surya Electricity'), ('ELECTRICITY', 'Coastal Power'),
        ('WATER', 'Krishna Water Board'), ('GAS', 'Agni Gas'),
        ('INTERNET', 'Vega Fibernet'), ('TV', 'Akash Play TV')
    ) AS b (kind, name)
    RETURNING id
)
INSERT INTO wallets (user_id, balance) SELECT id, 0 FROM billers;
