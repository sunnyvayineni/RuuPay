//! Payments between people

use crate::{
    App, AppError, Result,
    accounts::{self, Me},
    error::{Body, refused},
    live,
    money::Money,
    secrets,
    wallet::{self, DAILY_LIMIT, Kind},
};
use axum::{Json, extract::State};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::PgConnection;

#[derive(Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Payment {
    #[serde(skip)]
    pub id: i64,
    reference: String,
    sender_id: i64,
    sender_name: String,
    recipient_id: i64,
    recipient_name: String,
    amount: Money,
    note: Option<String>,
    pub status: String,
    pub failure_reason: Option<String>,
    created_at: DateTime<Utc>,
}

/// The PIN is checked before anything else happens
pub async fn check_pin(app: &App, user: i64, pin: String) -> Result<()> {
    let hash: String = sqlx::query_scalar("SELECT pin_hash FROM users WHERE id = $1")
        .bind(user)
        .fetch_one(&app.db)
        .await?;
    secrets::check(&app.db, &format!("pin:{user}"), pin, Some(hash), "Wrong payment PIN.").await
}

pub struct Order<'a> {
    pub sender: i64,
    pub recipient: i64,
    pub amount: Money,
    pub note: Option<&'a str>,
    pub key: &'a str,
}

/// Moves the money in the transaction of the caller. Both balances, both ledger entries and the payment are
/// saved together or not at all, so a crash at any moment leaves no half payment behind. A refused payment is
/// saved as FAILED, and its key always gets the same answer.
pub async fn pay(db: &mut PgConnection, order: Order<'_>) -> Result<Payment> {
    if order.sender == order.recipient {
        return refused("You can’t pay yourself.");
    }
    let mut wallets = wallet::lock(db, &[order.sender, order.recipient]).await?;
    if wallets.len() < 2 {
        return refused("We couldn’t find this person.");
    }
    // Whoever holds the lock sees all earlier payments with this key
    let earlier: Option<Payment> = sqlx::query_as("SELECT * FROM payments WHERE sender_id = $1 AND key = $2")
        .bind(order.sender)
        .bind(order.key)
        .fetch_optional(&mut *db)
        .await?;
    if let Some(earlier) = earlier {
        if earlier.recipient_id != order.recipient || earlier.amount != order.amount {
            return refused("This payment was already made with other details. Start a new one.");
        }
        return Ok(earlier);
    }

    wallets.sort_by_key(|wallet| wallet.user_id != order.sender);
    let [from, to] = wallets.as_mut_slice() else {
        unreachable!("two wallets were checked above")
    };
    let left_today = DAILY_LIMIT.0 - wallet::paid_today(db, order.sender).await?.0;
    let problem = if from.balance < order.amount {
        Some("You don’t have enough money in your wallet.".to_owned())
    } else if order.amount.0 > left_today {
        Some(format!(
            "The daily limit is {DAILY_LIMIT}. You can still pay {} today.",
            Money(left_today.max(0))
        ))
    } else {
        None
    };

    let reference = format!("TXN-{}", secrets::random_hex::<8>().to_uppercase());
    let payment: Payment = sqlx::query_as(
        "INSERT INTO payments (reference, sender_id, sender_name, recipient_id, recipient_name, amount, note, status, failure_reason, key)
         SELECT $1, s.id, s.full_name, r.id, r.full_name, $4, $5, $6, $7, $8 FROM users s, users r WHERE s.id = $2 AND r.id = $3
         RETURNING *",
    )
    .bind(&reference)
    .bind(order.sender)
    .bind(order.recipient)
    .bind(order.amount)
    .bind(order.note)
    .bind(if problem.is_none() { "COMPLETED" } else { "FAILED" })
    .bind(&problem)
    .bind(order.key)
    .fetch_one(&mut *db)
    .await?;
    if problem.is_some() {
        return Ok(payment);
    }

    wallet::book(db, from, Kind::Debit, order.amount, &reference, order.note).await?;
    wallet::book(db, to, Kind::Credit, order.amount, &reference, order.note).await?;
    live::refresh(db, order.sender).await?;
    live::tell(db, order.recipient, "RECEIVED", &payment.sender_name, Some(order.amount), order.note).await?;
    Ok(payment)
}

/// A refused payment is an error for the caller, after it was saved
pub fn answer(payment: Payment) -> Result<Json<Payment>> {
    match payment.failure_reason {
        Some(reason) => Err(AppError::Refused(reason)),
        None => Ok(Json(payment)),
    }
}

#[derive(Deserialize)]
pub struct NewPayment {
    to: i64,
    amount: Money,
    note: Option<String>,
    key: String,
    pin: String,
}

pub async fn create(State(app): State<App>, me: Me, Body(form): Body<NewPayment>) -> Result<Json<Payment>> {
    wallet::valid_key(&form.key)?;
    let note = wallet::valid_note(form.note)?;
    check_pin(&app, me.id, form.pin).await?;
    let mut tx = app.db.begin().await?;
    let payment = pay(
        &mut tx,
        Order {
            sender: me.id,
            recipient: form.to,
            amount: form.amount,
            note: note.as_deref(),
            key: &form.key,
        },
    )
    .await?;
    tx.commit().await?;
    answer(payment)
}

/// Newest first
pub async fn list(State(app): State<App>, me: Me) -> Result<Json<Vec<Payment>>> {
    Ok(Json(
        sqlx::query_as("SELECT * FROM payments WHERE sender_id = $1 OR (recipient_id = $1 AND status = 'COMPLETED') ORDER BY id DESC LIMIT 1000")
            .bind(me.id)
            .fetch_all(&app.db)
            .await?,
    ))
}

#[derive(Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Request {
    id: i64,
    requester_id: i64,
    requester_name: String,
    payer_id: i64,
    payer_name: String,
    amount: Money,
    note: Option<String>,
    status: String,
    created_at: DateTime<Utc>,
}

const MAX_OPEN: i64 = 5;
const MAX_PEOPLE: usize = 20;

#[derive(Deserialize)]
pub struct Share {
    person: i64,
    amount: Money,
}

#[derive(Deserialize)]
pub struct Ask {
    shares: Vec<Share>,
    note: Option<String>,
}

/// Asks one person, or several people who share a bill. Either everyone is asked or nobody.
pub async fn ask(State(app): State<App>, me: Me, Body(form): Body<Ask>) -> Result<Json<Vec<Request>>> {
    let note = wallet::valid_note(form.note)?;
    if form.shares.is_empty() || form.shares.len() > MAX_PEOPLE {
        return refused(format!("Choose 1 to {MAX_PEOPLE} people."));
    }
    let mut tx = app.db.begin().await?;
    // One at a time for each person who asks, so the count below stays right
    wallet::lock(&mut tx, &[me.id]).await?;
    let mut asked = vec![];
    for share in form.shares {
        let payer = accounts::person(&mut tx, share.person)
            .await?
            .filter(|p| p.biller_kind.is_none() && p.id != me.id);
        let Some(payer) = payer else {
            return refused("We couldn’t find this person.");
        };
        let open: i64 = sqlx::query_scalar("SELECT count(*) FROM requests WHERE requester_id = $1 AND payer_id = $2 AND status = 'OPEN'")
            .bind(me.id)
            .bind(payer.id)
            .fetch_one(&mut *tx)
            .await?;
        if open >= MAX_OPEN {
            return refused(format!("{} still has {MAX_OPEN} open requests from you.", payer.full_name));
        }
        let request: Request = sqlx::query_as(
            "INSERT INTO requests (requester_id, requester_name, payer_id, payer_name, amount, note)
             SELECT id, full_name, $2, $3, $4, $5 FROM users WHERE id = $1 RETURNING *",
        )
        .bind(me.id)
        .bind(payer.id)
        .bind(&payer.full_name)
        .bind(share.amount)
        .bind(&note)
        .fetch_one(&mut *tx)
        .await?;
        live::tell(&mut tx, payer.id, "REQUESTED", &request.requester_name, Some(share.amount), note.as_deref()).await?;
        asked.push(request);
    }
    live::refresh(&mut tx, me.id).await?;
    tx.commit().await?;
    Ok(Json(asked))
}

/// To and from me, newest first
pub async fn requests(State(app): State<App>, me: Me) -> Result<Json<Vec<Request>>> {
    Ok(Json(
        sqlx::query_as("SELECT * FROM requests WHERE requester_id = $1 OR payer_id = $1 ORDER BY id DESC LIMIT 200")
            .bind(me.id)
            .fetch_all(&app.db)
            .await?,
    ))
}

async fn lock_request(db: &mut PgConnection, id: i64) -> Result<Request> {
    sqlx::query_as("SELECT * FROM requests WHERE id = $1 FOR UPDATE")
        .bind(id)
        .fetch_optional(db)
        .await?
        .ok_or(AppError::NotFound)
}

#[derive(Deserialize)]
pub struct Pin {
    pin: String,
    key: String,
}

/// The payment and the request change together, so a request can only be paid once
pub async fn pay_request(State(app): State<App>, me: Me, axum::extract::Path(id): axum::extract::Path<i64>, Body(form): Body<Pin>) -> Result<Json<Payment>> {
    wallet::valid_key(&form.key)?;
    check_pin(&app, me.id, form.pin).await?;
    let mut tx = app.db.begin().await?;
    let request = lock_request(&mut tx, id).await?;
    if request.payer_id != me.id {
        return Err(AppError::NotFound);
    }
    if request.status == "PAID" {
        let payment = sqlx::query_as("SELECT p.* FROM payments p JOIN requests r ON r.payment_id = p.id WHERE r.id = $1")
            .bind(id)
            .fetch_one(&mut *tx)
            .await?;
        return Ok(Json(payment));
    }
    if request.status != "OPEN" {
        return refused("This request is no longer open.");
    }
    let order = Order {
        sender: me.id,
        recipient: request.requester_id,
        amount: request.amount,
        note: request.note.as_deref(),
        key: &form.key,
    };
    let payment = pay(&mut tx, order).await?;
    if payment.status == "COMPLETED" {
        sqlx::query("UPDATE requests SET status = 'PAID', payment_id = $2 WHERE id = $1")
            .bind(id)
            .bind(payment.id)
            .execute(&mut *tx)
            .await?;
    }
    tx.commit().await?;
    answer(payment)
}

/// The person who was asked says no, or the person who asked takes it back
pub async fn close_request(State(app): State<App>, me: Me, axum::extract::Path(id): axum::extract::Path<i64>) -> Result<Json<serde_json::Value>> {
    let mut tx = app.db.begin().await?;
    let request = lock_request(&mut tx, id).await?;
    let declined = request.payer_id == me.id;
    if !declined && request.requester_id != me.id {
        return Err(AppError::NotFound);
    }
    if request.status != "OPEN" {
        return refused("This request is no longer open.");
    }
    sqlx::query("UPDATE requests SET status = $2 WHERE id = $1")
        .bind(id)
        .bind(if declined { "DECLINED" } else { "CANCELLED" })
        .execute(&mut *tx)
        .await?;
    if declined {
        live::tell(
            &mut tx,
            request.requester_id,
            "DECLINED",
            &request.payer_name,
            Some(request.amount),
            request.note.as_deref(),
        )
        .await?;
    } else {
        live::refresh(&mut tx, request.payer_id).await?;
    }
    tx.commit().await?;
    Ok(Json(serde_json::json!({ "ok": true })))
}
