//! Accounts, signing in and everything in the profile

use crate::{
    App, AppError, Result,
    error::{Body, refused},
    live, secrets, wallet,
};
use axum::{
    Json,
    extract::{FromRequestParts, Path, Query, State},
    http::{HeaderMap, header, request::Parts},
};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use sqlx::{PgConnection, PgPool};

const SESSION_DAYS: i32 = 7;
/// The website signs out after 30 minutes without a touch. This is for pages that were closed before.
const IDLE_MINUTES: i32 = 60;

/// Part of every query that looks for a login
const IS_VALID: &str = "created_at > now() - make_interval(days => $2) AND last_used_at > now() - make_interval(mins => $3)";

/// Someone who is signed in
pub struct Me {
    pub id: i64,
    session_id: i64,
}

/// Also signed in, but this request does not count as using the app
pub struct Visitor {
    pub user_id: i64,
    session_id: i64,
}

fn token_in(headers: &HeaderMap) -> Option<&str> {
    headers.get(header::AUTHORIZATION)?.to_str().ok()?.strip_prefix("Bearer ")
}

impl FromRequestParts<App> for Visitor {
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, app: &App) -> Result<Self> {
        let token = token_in(&parts.headers).ok_or(AppError::SignedOut)?;
        let found: Option<(i64, i64)> = sqlx::query_as(&format!(
            "SELECT id, user_id FROM sessions WHERE token_hash = $1 AND NOT half_done AND {IS_VALID}"
        ))
        .bind(secrets::sha256(token))
        .bind(SESSION_DAYS)
        .bind(IDLE_MINUTES)
        .fetch_optional(&app.db)
        .await?;
        let (session_id, user_id) = found.ok_or(AppError::SignedOut)?;
        Ok(Visitor { user_id, session_id })
    }
}

impl Visitor {
    pub async fn is_still_signed_in(&self, db: &PgPool) -> Result<bool> {
        let found: Option<i32> = sqlx::query_scalar(&format!("SELECT 1 FROM sessions WHERE id = $1 AND {IS_VALID}"))
            .bind(self.session_id)
            .bind(SESSION_DAYS)
            .bind(IDLE_MINUTES)
            .fetch_optional(db)
            .await?;
        Ok(found.is_some())
    }
}

impl FromRequestParts<App> for Me {
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, app: &App) -> Result<Self> {
        let visitor = Visitor::from_request_parts(parts, app).await?;
        sqlx::query("UPDATE sessions SET last_used_at = now() WHERE id = $1 AND last_used_at < now() - interval '1 minute'")
            .bind(visitor.session_id)
            .execute(&app.db)
            .await?;
        Ok(Me {
            id: visitor.user_id,
            session_id: visitor.session_id,
        })
    }
}

#[derive(sqlx::FromRow)]
struct User {
    id: i64,
    pay_id: String,
    email: String,
    full_name: String,
    phone: Option<String>,
    password_hash: String,
    code_hash: Option<String>,
    recovery_hash: Option<String>,
}

async fn user(db: &PgPool, id: i64) -> Result<User> {
    Ok(sqlx::query_as("SELECT * FROM users WHERE id = $1").bind(id).fetch_one(db).await?)
}

/// Finds an account by email or Pay ID
async fn user_named(db: &PgPool, login: &str) -> Result<Option<User>> {
    let login = login.trim().to_lowercase();
    let pay_id = login.strip_suffix("@ruupay").unwrap_or(&login);
    // An email always contains an @ and a Pay ID never does, so this finds at most one
    Ok(sqlx::query_as("SELECT * FROM users WHERE email = $1 OR pay_id = $2")
        .bind(&login)
        .bind(pay_id)
        .fetch_optional(db)
        .await?)
}

/// Such as "Chrome on Mac"
fn device(headers: &HeaderMap) -> String {
    let agent = headers.get(header::USER_AGENT).and_then(|value| value.to_str().ok()).unwrap_or("");
    let first = |names: &[(&str, &'static str)], other| names.iter().find(|(part, _)| agent.contains(part)).map_or(other, |(_, name)| *name);
    let browser = first(
        &[
            ("Edg", "Edge"),
            ("OPR/", "Opera"),
            ("SamsungBrowser", "Samsung Internet"),
            ("Firefox", "Firefox"),
            ("FxiOS", "Firefox"),
            ("CriOS", "Chrome"),
            ("Chrome", "Chrome"),
            ("Safari", "Safari"),
        ],
        "A browser",
    );
    let system = first(
        &[
            ("iPhone", "iPhone"),
            ("iPad", "iPad"),
            ("Android", "Android"),
            ("Windows", "Windows"),
            ("Mac OS", "Mac"),
            ("Linux", "Linux"),
        ],
        "an unknown device",
    );
    format!("{browser} on {system}")
}

async fn new_session(db: &mut PgConnection, user: i64, half_done: bool, headers: &HeaderMap) -> Result<String> {
    let token = secrets::random_hex::<32>();
    sqlx::query("INSERT INTO sessions (token_hash, user_id, half_done, device) VALUES ($1, $2, $3, $4)")
        .bind(secrets::sha256(&token))
        .bind(user)
        .bind(half_done)
        .bind(device(headers))
        .execute(db)
        .await?;
    Ok(token)
}

fn clean<'a>(text: &'a str, name: &str, max: usize) -> Result<&'a str> {
    let text = text.trim();
    if text.is_empty() {
        return refused(format!("{name} is missing."));
    }
    if text.chars().count() > max {
        return refused(format!("{name} is too long."));
    }
    Ok(text)
}

fn digits(text: &str, count: usize, name: &str) -> Result<()> {
    if text.len() == count && text.bytes().all(|b| b.is_ascii_digit()) {
        return Ok(());
    }
    refused(format!("{name} must have {count} digits."))
}

/// The PINs that people try first
fn hard_to_guess(pin: &str) -> Result<()> {
    digits(pin, 4, "The payment PIN")?;
    let steps: Vec<i16> = pin.as_bytes().windows(2).map(|pair| i16::from(pair[1]) - i16::from(pair[0])).collect();
    if steps.iter().all(|step| *step == steps[0] && step.abs() <= 1) {
        return refused("This PIN is too easy to guess. Try another one.");
    }
    Ok(())
}

fn good_password(password: &str) -> Result<()> {
    if (8..=128).contains(&password.chars().count()) {
        Ok(())
    } else {
        refused("Use at least 8 characters for your password.")
    }
}

fn phone_number(phone: Option<String>) -> Result<Option<String>> {
    let phone = phone.map(|text| text.trim().to_owned()).filter(|text| !text.is_empty());
    match &phone {
        Some(text) if text.len() > 20 || !text.chars().all(|c| c.is_ascii_digit() || " +-".contains(c)) => refused("Enter a valid phone number."),
        _ => Ok(phone),
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Registration {
    full_name: String,
    pay_id: String,
    email: String,
    password: String,
    payment_pin: String,
}

pub async fn register(State(app): State<App>, headers: HeaderMap, Body(form): Body<Registration>) -> Result<Json<Value>> {
    let name = clean(&form.full_name, "Your name", 80)?;
    let pay_id = form.pay_id.trim().to_lowercase();
    let pay_id = pay_id.strip_suffix("@ruupay").unwrap_or(&pay_id);
    let fine = (3..=30).contains(&pay_id.len())
        && pay_id.starts_with(|c: char| c.is_ascii_lowercase())
        && pay_id.ends_with(|c: char| c.is_ascii_lowercase() || c.is_ascii_digit())
        && pay_id.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'.' || b == b'-');
    if !fine {
        return refused("Use 3 to 30 letters, numbers, dots or dashes for your Pay ID, and start with a letter.");
    }
    let email = clean(&form.email, "Your email", 128)?.to_lowercase();
    if !email
        .split_once('@')
        .is_some_and(|(user, host)| !user.is_empty() && host.contains('.') && !host.contains('@') && !email.contains(char::is_whitespace))
    {
        return refused("Enter a valid email address.");
    }
    good_password(&form.password)?;
    hard_to_guess(&form.payment_pin)?;
    let password = secrets::hash(form.password).await?;
    let pin = secrets::hash(form.payment_pin).await?;

    let mut tx = app.db.begin().await?;
    let id: i64 = sqlx::query_scalar("INSERT INTO users (pay_id, email, full_name, password_hash, pin_hash) VALUES ($1, $2, $3, $4, $5) RETURNING id")
        .bind(pay_id)
        .bind(&email)
        .bind(name)
        .bind(password)
        .bind(pin)
        .fetch_one(&mut *tx)
        .await
        .map_err(|error| match error.as_database_error().and_then(|e| e.constraint()) {
            Some("users_pay_id_key") => AppError::Refused(format!("{pay_id}@ruupay is taken. Try another one.")),
            Some("users_email_key") => AppError::Refused("This email already has an account. Sign in instead.".into()),
            _ => error.into(),
        })?;
    wallet::open(&mut tx, id).await?;
    let token = new_session(&mut tx, id, false, &headers).await?;
    tx.commit().await?;
    Ok(Json(json!({ "token": token })))
}

#[derive(Deserialize)]
pub struct Login {
    login: String,
    password: String,
}

pub async fn login(State(app): State<App>, headers: HeaderMap, Body(form): Body<Login>) -> Result<Json<Value>> {
    let user = user_named(&app.db, &form.login).await?;
    // Unknown names are paused too, so the pause does not tell which accounts exist
    let key = match &user {
        Some(user) => format!("password:{}", user.id),
        None => format!("unknown:{}", secrets::sha256(&form.login.trim().to_lowercase())),
    };
    secrets::check(
        &app.db,
        &key,
        form.password,
        user.as_ref().map(|u| u.password_hash.clone()),
        "Wrong Pay ID, email or password.",
    )
    .await?;
    let user = user.ok_or(AppError::SignedOut)?;

    let mut tx = app.db.begin().await?;
    sqlx::query("DELETE FROM sessions WHERE created_at < now() - make_interval(days => $1) OR last_used_at < now() - make_interval(mins => $2)")
        .bind(SESSION_DAYS)
        .bind(IDLE_MINUTES)
        .execute(&mut *tx)
        .await?;
    let token = new_session(&mut tx, user.id, user.code_hash.is_some(), &headers).await?;
    if user.code_hash.is_none() {
        live::tell(&mut tx, user.id, "SIGNED_IN", &device(&headers), None, None).await?;
    }
    tx.commit().await?;
    Ok(Json(if user.code_hash.is_some() {
        json!({ "challenge": token })
    } else {
        json!({ "token": token })
    }))
}

#[derive(Deserialize)]
pub struct SecondStep {
    challenge: String,
    code: String,
}

/// The challenge proves that the password was right
pub async fn second_step(State(app): State<App>, headers: HeaderMap, Body(form): Body<SecondStep>) -> Result<Json<Value>> {
    let challenge = secrets::sha256(&form.challenge);
    let id: Option<i64> = sqlx::query_scalar("SELECT user_id FROM sessions WHERE token_hash = $1 AND half_done AND created_at > now() - interval '5 minutes'")
        .bind(&challenge)
        .fetch_optional(&app.db)
        .await?;
    let Some(id) = id else {
        return refused("That took too long. Please sign in again.");
    };
    secrets::check(
        &app.db,
        &format!("code:{id}"),
        form.code,
        user(&app.db, id).await?.code_hash,
        "Wrong code. Please try again.",
    )
    .await?;

    let mut tx = app.db.begin().await?;
    sqlx::query("DELETE FROM sessions WHERE token_hash = $1")
        .bind(challenge)
        .execute(&mut *tx)
        .await?;
    let token = new_session(&mut tx, id, false, &headers).await?;
    live::tell(&mut tx, id, "SIGNED_IN", &device(&headers), None, None).await?;
    tx.commit().await?;
    Ok(Json(json!({ "token": token })))
}

pub async fn logout(State(app): State<App>, headers: HeaderMap) -> Result<Json<Value>> {
    if let Some(token) = token_in(&headers) {
        sqlx::query("DELETE FROM sessions WHERE token_hash = $1")
            .bind(secrets::sha256(token))
            .execute(&app.db)
            .await?;
    }
    done()
}

fn done() -> Result<Json<Value>> {
    Ok(Json(json!({ "ok": true })))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Recovery {
    login: String,
    code: String,
    new_password: String,
}

/// For people who forgot their password but kept their recovery code. The code works once.
pub async fn recover(State(app): State<App>, Body(form): Body<Recovery>) -> Result<Json<Value>> {
    good_password(&form.new_password)?;
    let user = user_named(&app.db, &form.login).await?;
    let key = match &user {
        Some(user) => format!("recovery:{}", user.id),
        None => format!("unknown-recovery:{}", secrets::sha256(&form.login.trim().to_lowercase())),
    };
    let code: String = form.code.to_uppercase().chars().filter(char::is_ascii_alphanumeric).collect();
    secrets::check(
        &app.db,
        &key,
        code,
        user.as_ref().and_then(|u| u.recovery_hash.clone()),
        "Wrong Pay ID, email or recovery code.",
    )
    .await?;
    let user = user.ok_or(AppError::SignedOut)?;
    let password = secrets::hash(form.new_password).await?;

    let mut tx = app.db.begin().await?;
    let changed = sqlx::query("UPDATE users SET password_hash = $2, recovery_hash = NULL, code_hash = NULL WHERE id = $1 AND recovery_hash = $3")
        .bind(user.id)
        .bind(password)
        .bind(user.recovery_hash)
        .execute(&mut *tx)
        .await?;
    if changed.rows_affected() == 0 {
        return refused("This recovery code has already been used.");
    }
    sqlx::query("DELETE FROM sessions WHERE user_id = $1").bind(user.id).execute(&mut *tx).await?;
    sqlx::query("DELETE FROM attempts WHERE key = $1")
        .bind(format!("password:{}", user.id))
        .execute(&mut *tx)
        .await?;
    live::tell(&mut tx, user.id, "PASSWORD_CHANGED", "", None, None).await?;
    tx.commit().await?;
    done()
}

pub async fn profile(State(app): State<App>, me: Me) -> Result<Json<Value>> {
    let user = user(&app.db, me.id).await?;
    Ok(Json(json!({
        "id": user.id, "payId": user.pay_id, "email": user.email, "fullName": user.full_name, "phone": user.phone,
        "signInCode": user.code_hash.is_some(), "recoveryCode": user.recovery_hash.is_some(),
    })))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileChange {
    full_name: String,
    phone: Option<String>,
}

pub async fn change_profile(State(app): State<App>, me: Me, Body(form): Body<ProfileChange>) -> Result<Json<Value>> {
    sqlx::query("UPDATE users SET full_name = $2, phone = $3 WHERE id = $1")
        .bind(me.id)
        .bind(clean(&form.full_name, "Your name", 80)?)
        .bind(phone_number(form.phone)?)
        .execute(&app.db)
        .await?;
    done()
}

/// Changes of secrets need the password, so an open page is not enough
async fn check_password(app: &App, me: &Me, password: String) -> Result<()> {
    let hash = user(&app.db, me.id).await?.password_hash;
    secrets::check(&app.db, &format!("password:{}", me.id), password, Some(hash), "Wrong password.").await
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PasswordChange {
    password: String,
    new_password: String,
}

/// Also signs out every other device
pub async fn change_password(State(app): State<App>, me: Me, Body(form): Body<PasswordChange>) -> Result<Json<Value>> {
    good_password(&form.new_password)?;
    check_password(&app, &me, form.password).await?;
    let hash = secrets::hash(form.new_password).await?;
    let mut tx = app.db.begin().await?;
    sqlx::query("UPDATE users SET password_hash = $2 WHERE id = $1")
        .bind(me.id)
        .bind(hash)
        .execute(&mut *tx)
        .await?;
    sqlx::query("DELETE FROM sessions WHERE user_id = $1 AND id <> $2")
        .bind(me.id)
        .bind(me.session_id)
        .execute(&mut *tx)
        .await?;
    live::tell(&mut tx, me.id, "PASSWORD_CHANGED", "", None, None).await?;
    tx.commit().await?;
    done()
}

#[derive(Deserialize)]
pub struct PinChange {
    password: String,
    pin: String,
}

pub async fn change_pin(State(app): State<App>, me: Me, Body(form): Body<PinChange>) -> Result<Json<Value>> {
    hard_to_guess(&form.pin)?;
    check_password(&app, &me, form.password).await?;
    let hash = secrets::hash(form.pin).await?;
    let mut tx = app.db.begin().await?;
    sqlx::query("UPDATE users SET pin_hash = $2 WHERE id = $1")
        .bind(me.id)
        .bind(hash)
        .execute(&mut *tx)
        .await?;
    live::tell(&mut tx, me.id, "PIN_CHANGED", "", None, None).await?;
    tx.commit().await?;
    done()
}

#[derive(Deserialize)]
pub struct CodeChange {
    password: String,
    /// None turns the code off
    code: Option<String>,
}

pub async fn change_sign_in_code(State(app): State<App>, me: Me, Body(form): Body<CodeChange>) -> Result<Json<Value>> {
    if let Some(code) = &form.code {
        digits(code, 6, "The sign-in code")?;
    }
    check_password(&app, &me, form.password).await?;
    let hash = match form.code {
        Some(code) => Some(secrets::hash(code).await?),
        None => None,
    };
    sqlx::query("UPDATE users SET code_hash = $2 WHERE id = $1")
        .bind(me.id)
        .bind(hash)
        .execute(&app.db)
        .await?;
    done()
}

#[derive(Deserialize)]
pub struct Password {
    password: String,
}

/// Shows a new recovery code once. The old one stops working.
pub async fn new_recovery_code(State(app): State<App>, me: Me, Body(form): Body<Password>) -> Result<Json<Value>> {
    check_password(&app, &me, form.password).await?;
    let code = secrets::recovery_code();
    let hash = secrets::hash(code.replace('-', "")).await?;
    sqlx::query("UPDATE users SET recovery_hash = $2 WHERE id = $1")
        .bind(me.id)
        .bind(hash)
        .execute(&app.db)
        .await?;
    Ok(Json(json!({ "code": code })))
}

#[derive(Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Session {
    id: i64,
    device: String,
    created_at: DateTime<Utc>,
    last_used_at: DateTime<Utc>,
    current: bool,
}

pub async fn sessions(State(app): State<App>, me: Me) -> Result<Json<Vec<Session>>> {
    let list = sqlx::query_as(&format!(
        "SELECT id, device, created_at, last_used_at, id = $4 AS current FROM sessions
         WHERE user_id = $1 AND NOT half_done AND {IS_VALID} ORDER BY id = $4 DESC, last_used_at DESC"
    ))
    .bind(me.id)
    .bind(SESSION_DAYS)
    .bind(IDLE_MINUTES)
    .bind(me.session_id)
    .fetch_all(&app.db)
    .await?;
    Ok(Json(list))
}

pub async fn end_other_sessions(State(app): State<App>, me: Me) -> Result<Json<Value>> {
    sqlx::query("DELETE FROM sessions WHERE user_id = $1 AND id <> $2")
        .bind(me.id)
        .bind(me.session_id)
        .execute(&app.db)
        .await?;
    done()
}

/// What everyone may see of someone else
#[derive(Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Person {
    pub id: i64,
    pub full_name: String,
    pub pay_id: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub biller_kind: Option<String>,
}

const PERSON: &str = "SELECT id, full_name, pay_id, biller_kind FROM users";

pub async fn person(db: &mut PgConnection, id: i64) -> Result<Option<Person>> {
    Ok(sqlx::query_as(&format!("{PERSON} WHERE id = $1")).bind(id).fetch_optional(db).await?)
}

pub async fn show_person(State(app): State<App>, _: Me, Path(id): Path<i64>) -> Result<Json<Person>> {
    person(&mut *app.db.acquire().await?, id).await?.map(Json).ok_or(AppError::NotFound)
}

#[derive(Deserialize)]
pub struct Search {
    query: String,
}

/// A whole Pay ID finds exactly this account. Other text finds people with similar names.
pub async fn find_people(State(app): State<App>, me: Me, Query(Search { query }): Query<Search>) -> Result<Json<Vec<Person>>> {
    let text = query.trim().to_lowercase();
    if let Some(pay_id) = text.strip_suffix("@ruupay") {
        return Ok(Json(
            sqlx::query_as(&format!("{PERSON} WHERE pay_id = $1")).bind(pay_id).fetch_all(&app.db).await?,
        ));
    }
    if text.chars().count() < 3 {
        return Ok(Json(vec![]));
    }
    let pattern = text.replace('\\', "\\\\").replace('%', "\\%").replace('_', "\\_");
    let people = sqlx::query_as(&format!(
        "{PERSON} WHERE biller_kind IS NULL AND id <> $2 AND (lower(full_name) LIKE '%' || $1 || '%' OR pay_id LIKE $1 || '%')
         ORDER BY full_name, id LIMIT 10"
    ))
    .bind(pattern)
    .bind(me.id)
    .fetch_all(&app.db)
    .await?;
    Ok(Json(people))
}

pub async fn billers(State(app): State<App>, _: Me) -> Result<Json<Vec<Person>>> {
    Ok(Json(
        sqlx::query_as(&format!("{PERSON} WHERE biller_kind IS NOT NULL ORDER BY id"))
            .fetch_all(&app.db)
            .await?,
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn easy_pins_are_refused() {
        for pin in ["1234", "4321", "0000", "9999", "123", "12a4", "१२३४"] {
            assert!(hard_to_guess(pin).is_err(), "{pin}");
        }
        for pin in ["4821", "1357", "1123"] {
            assert!(hard_to_guess(pin).is_ok(), "{pin}");
        }
    }

    #[test]
    fn devices_have_names() {
        let name = |agent: &str| {
            let mut headers = HeaderMap::new();
            headers.insert(header::USER_AGENT, agent.parse().unwrap());
            device(&headers)
        };
        assert_eq!(
            name("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/140.0 Safari/537.36"),
            "Chrome on Mac"
        );
        assert_eq!(
            name("Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Version/19.0 Safari/604.1"),
            "Safari on iPhone"
        );
        assert_eq!(name("curl/8"), "A browser on an unknown device");
    }
}
