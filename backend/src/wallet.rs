//! Balances, and the ledger that explains them

use crate::{
    App, Result,
    accounts::Me,
    error::{Body, refused},
    live,
    money::Money,
    secrets,
};
use axum::{Json, extract::State};
use chrono::{DateTime, SubsecRound, Utc};
use serde::{Deserialize, Serialize};
use sqlx::PgConnection;

const WELCOME: Money = Money::rupees(25_000);
const MAX_MOVE: Money = Money::rupees(100_000);
pub const DAILY_LIMIT: Money = Money::rupees(100_000);

#[derive(sqlx::FromRow)]
pub struct Wallet {
    pub user_id: i64,
    pub balance: Money,
    last_no: i64,
    last_hash: String,
}

/// Locks wallets until the end of the transaction, always in the same order, so that two payments never wait
/// for each other.
pub async fn lock(db: &mut PgConnection, users: &[i64]) -> Result<Vec<Wallet>> {
    Ok(sqlx::query_as("SELECT * FROM wallets WHERE user_id = ANY($1) ORDER BY user_id FOR UPDATE")
        .bind(users)
        .fetch_all(db)
        .await?)
}

pub enum Kind {
    Credit,
    Debit,
}

/// Changes the balance and writes the entry that explains it. The wallet must be locked.
pub async fn book(db: &mut PgConnection, wallet: &mut Wallet, kind: Kind, amount: Money, reference: &str, note: Option<&str>) -> Result<()> {
    let (name, balance) = match kind {
        Kind::Credit => ("CREDIT", Money(wallet.balance.0 + amount.0)),
        Kind::Debit => ("DEBIT", Money(wallet.balance.0 - amount.0)),
    };
    let at = Utc::now().trunc_subsecs(3);
    let no = wallet.last_no + 1;
    // The browser calculates the same (see ledger.ts). Each hash contains the one before it, so nobody can
    // change an old entry without changing all later ones.
    let hash = secrets::sha256(&format!(
        "{}:{no}:{reference}:{name}:{}:{}:{}:{}:{}",
        wallet.user_id,
        amount.0,
        balance.0,
        at.timestamp_millis(),
        wallet.last_hash,
        note.unwrap_or("")
    ));
    sqlx::query("INSERT INTO ledger (user_id, no, reference, kind, amount, balance, note, hash, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)")
        .bind(wallet.user_id)
        .bind(no)
        .bind(reference)
        .bind(name)
        .bind(amount)
        .bind(balance)
        .bind(note)
        .bind(&hash)
        .bind(at)
        .execute(&mut *db)
        .await?;
    sqlx::query("UPDATE wallets SET balance = $2, last_no = $3, last_hash = $4 WHERE user_id = $1")
        .bind(wallet.user_id)
        .bind(balance)
        .bind(no)
        .bind(&hash)
        .execute(db)
        .await?;
    *wallet = Wallet {
        user_id: wallet.user_id,
        balance,
        last_no: no,
        last_hash: hash,
    };
    Ok(())
}

/// A new account starts with play money
pub async fn open(db: &mut PgConnection, user: i64) -> Result<()> {
    sqlx::query("INSERT INTO wallets (user_id, balance) VALUES ($1, 0)")
        .bind(user)
        .execute(&mut *db)
        .await?;
    for mut wallet in lock(db, &[user]).await? {
        book(db, &mut wallet, Kind::Credit, WELCOME, "WELCOME", None).await?;
    }
    Ok(())
}

/// What this person paid since midnight in India
pub async fn paid_today(db: &mut PgConnection, user: i64) -> Result<Money> {
    Ok(sqlx::query_scalar(
        "SELECT coalesce(sum(amount), 0)::bigint FROM payments WHERE sender_id = $1 AND status = 'COMPLETED'
         AND created_at >= date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata'",
    )
    .bind(user)
    .fetch_one(db)
    .await?)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WalletView {
    balance: Money,
    paid_today: Money,
    daily_limit: Money,
}

pub async fn show(State(app): State<App>, me: Me) -> Result<Json<WalletView>> {
    let mut db = app.db.acquire().await?;
    let balance = sqlx::query_scalar("SELECT balance FROM wallets WHERE user_id = $1")
        .bind(me.id)
        .fetch_one(&mut *db)
        .await?;
    Ok(Json(WalletView {
        balance,
        paid_today: paid_today(&mut db, me.id).await?,
        daily_limit: DAILY_LIMIT,
    }))
}

#[derive(Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Entry {
    no: i64,
    reference: String,
    kind: String,
    amount: Money,
    balance: Money,
    note: Option<String>,
    hash: String,
    created_at: DateTime<Utc>,
}

/// Newest first
pub async fn ledger(State(app): State<App>, me: Me) -> Result<Json<Vec<Entry>>> {
    Ok(Json(
        sqlx::query_as("SELECT * FROM ledger WHERE user_id = $1 ORDER BY no DESC")
            .bind(me.id)
            .fetch_all(&app.db)
            .await?,
    ))
}

#[derive(Deserialize)]
pub struct Move {
    amount: Money,
    note: Option<String>,
    /// The same key is the same request, so trying again never counts twice
    key: String,
}

pub async fn add_money(state: State<App>, me: Me, form: Body<Move>) -> Result<Json<Money>> {
    move_money(state, me, form, Kind::Credit).await
}

pub async fn withdraw(state: State<App>, me: Me, form: Body<Move>) -> Result<Json<Money>> {
    move_money(state, me, form, Kind::Debit).await
}

async fn move_money(State(app): State<App>, me: Me, Body(form): Body<Move>, kind: Kind) -> Result<Json<Money>> {
    let prefix = if matches!(kind, Kind::Credit) { "ADD" } else { "OUT" };
    let reference = format!("{prefix}-{}", valid_key(&form.key)?);
    let note = valid_note(form.note)?;
    if form.amount > MAX_MOVE {
        return refused(format!("You can move up to {MAX_MOVE} at a time."));
    }
    let mut tx = app.db.begin().await?;
    let mut wallets = lock(&mut tx, &[me.id]).await?;
    let wallet = &mut wallets[0];
    let earlier: Option<Money> = sqlx::query_scalar("SELECT amount FROM ledger WHERE user_id = $1 AND reference = $2")
        .bind(me.id)
        .bind(&reference)
        .fetch_optional(&mut *tx)
        .await?;
    match earlier {
        Some(amount) if amount == form.amount => return Ok(Json(wallet.balance)),
        Some(_) => return refused("This was already done with another amount. Check your balance first."),
        None => {}
    }
    if matches!(kind, Kind::Debit) && wallet.balance < form.amount {
        return refused("You don’t have enough money in your wallet.");
    }
    book(&mut tx, wallet, kind, form.amount, &reference, note.as_deref()).await?;
    live::refresh(&mut tx, me.id).await?;
    tx.commit().await?;
    Ok(Json(wallet.balance))
}

pub fn valid_key(key: &str) -> Result<&str> {
    let fine = (8..=64).contains(&key.len()) && key.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-');
    if fine { Ok(key) } else { refused("Please check the details and try again.") }
}

pub fn valid_note(note: Option<String>) -> Result<Option<String>> {
    let note = note.map(|text| text.trim().to_owned()).filter(|text| !text.is_empty());
    if note.as_ref().is_some_and(|text| text.chars().count() > 140) {
        return refused("Keep the note to 140 characters or less.");
    }
    Ok(note)
}
