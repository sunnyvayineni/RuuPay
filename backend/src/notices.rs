//! The list behind the bell

use crate::{App, Result, accounts::Me, money::Money};
use axum::{Json, extract::State};
use chrono::{DateTime, Utc};
use serde::Serialize;
use serde_json::{Value, json};

#[derive(Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Notice {
    id: i64,
    kind: String,
    name: String,
    amount: Option<Money>,
    note: Option<String>,
    created_at: DateTime<Utc>,
    unread: bool,
}

/// Newest first
pub async fn list(State(app): State<App>, me: Me) -> Result<Json<Vec<Notice>>> {
    Ok(Json(
        sqlx::query_as(
            "SELECT n.id, n.kind, n.name, n.amount, n.note, n.created_at, n.created_at > u.notices_seen_at AS unread
             FROM notices n JOIN users u ON u.id = n.user_id WHERE n.user_id = $1 ORDER BY n.id DESC LIMIT 50",
        )
        .bind(me.id)
        .fetch_all(&app.db)
        .await?,
    ))
}

pub async fn seen(State(app): State<App>, me: Me) -> Result<Json<Value>> {
    sqlx::query("UPDATE users SET notices_seen_at = now() WHERE id = $1")
        .bind(me.id)
        .execute(&app.db)
        .await?;
    Ok(Json(json!({ "ok": true })))
}
