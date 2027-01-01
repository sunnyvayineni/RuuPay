//! The server of RuuPay, a demo wallet with play money

mod accounts;
mod error;
mod live;
mod money;
mod notices;
mod payments;
mod secrets;
mod wallet;

use axum::{
    Json, Router,
    extract::{DefaultBodyLimit, State},
    routing::{delete, get, post, put},
};
use error::{AppError, Result};
use serde_json::{Value, json};
use sqlx::{PgPool, postgres::PgPoolOptions};
use std::{env, time::Duration};
use tokio::{net::TcpListener, signal, sync::broadcast};

#[derive(Clone)]
pub struct App {
    db: PgPool,
    pages: broadcast::Sender<live::News>,
}

fn routes(app: App) -> Router {
    Router::new()
        .route("/api/status", get(status))
        .route("/api/auth/register", post(accounts::register))
        .route("/api/auth/login", post(accounts::login))
        .route("/api/auth/code", post(accounts::second_step))
        .route("/api/auth/recover", post(accounts::recover))
        .route("/api/auth/logout", post(accounts::logout))
        .route("/api/me", get(accounts::profile).put(accounts::change_profile))
        .route("/api/me/password", put(accounts::change_password))
        .route("/api/me/pin", put(accounts::change_pin))
        .route("/api/me/code", put(accounts::change_sign_in_code))
        .route("/api/me/recovery-code", post(accounts::new_recovery_code))
        .route("/api/me/sessions", get(accounts::sessions))
        .route("/api/me/other-sessions", delete(accounts::end_other_sessions))
        .route("/api/people", get(accounts::find_people))
        .route("/api/people/{id}", get(accounts::show_person))
        .route("/api/billers", get(accounts::billers))
        .route("/api/wallet", get(wallet::show))
        .route("/api/wallet/add", post(wallet::add_money))
        .route("/api/wallet/withdraw", post(wallet::withdraw))
        .route("/api/ledger", get(wallet::ledger))
        .route("/api/payments", get(payments::list).post(payments::create))
        .route("/api/requests", get(payments::requests).post(payments::ask))
        .route("/api/requests/{id}", delete(payments::close_request))
        .route("/api/requests/{id}/pay", post(payments::pay_request))
        .route("/api/notices", get(notices::list))
        .route("/api/notices/seen", post(notices::seen))
        .route("/api/events", get(live::events))
        .fallback(|| async { AppError::NotFound })
        .layer(DefaultBodyLimit::max(16 * 1024))
        .with_state(app)
}

/// Public. Also tells whether the database answers.
async fn status(State(app): State<App>) -> Result<Json<Value>> {
    let (people, payments, entries): (i64, i64, i64) = sqlx::query_as(
        "SELECT (SELECT count(*) FROM users WHERE biller_kind IS NULL), (SELECT count(*) FROM payments WHERE status = 'COMPLETED'), (SELECT count(*) FROM ledger)",
    )
    .fetch_one(&app.db)
    .await?;
    Ok(Json(json!({ "people": people, "payments": payments, "entries": entries })))
}

#[tokio::main]
async fn main() -> std::result::Result<(), Box<dyn std::error::Error>> {
    tracing_subscriber::fmt()
        .with_env_filter(env::var("RUST_LOG").unwrap_or_else(|_| "info,sqlx=warn".into()))
        .init();

    // Hosting companies often give two addresses. Live news need the direct one.
    let address = ["DATABASE_URL_UNPOOLED", "DATABASE_URL"]
        .iter()
        .find_map(|name| env::var(name).ok().filter(|value| !value.is_empty()));
    let address = address.ok_or("DATABASE_URL is missing")?;
    let db = PgPoolOptions::new()
        .max_connections(10)
        .acquire_timeout(Duration::from_secs(8))
        .connect(&address)
        .await?;
    sqlx::migrate!().run(&db).await?;

    let (pages, _) = broadcast::channel(1024);
    tokio::spawn(live::listen(db.clone(), pages.clone()));

    let port = env::var("PORT").unwrap_or_else(|_| "9080".into());
    let host = env::var("HOST").unwrap_or_else(|_| "127.0.0.1".into());
    let listener = TcpListener::bind(format!("{host}:{port}")).await?;
    tracing::info!("RuuPay is running on port {port}");

    // Requests that are running may finish. Live connections never end by themselves, so they are cut.
    let server = axum::serve(listener, routes(App { db, pages })).with_graceful_shutdown(stop());
    tokio::select! {
        result = server => result?,
        () = async { stop().await; tokio::time::sleep(Duration::from_secs(5)).await } => {}
    }
    Ok(())
}

async fn stop() {
    let mut terminate = signal::unix::signal(signal::unix::SignalKind::terminate()).expect("signals work");
    tokio::select! {
        _ = signal::ctrl_c() => {}
        _ = terminate.recv() => {}
    }
}
