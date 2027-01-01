//! News for open pages. PostgreSQL passes them on when a transaction is saved, so a page never hears about
//! money that did not move, and several copies of this server can run side by side.

use crate::{App, Result, accounts::Visitor, money::Money};
use axum::{
    extract::State,
    http::header,
    response::{
        IntoResponse,
        sse::{Event, Sse},
    },
};
use serde::{Deserialize, Serialize};
use sqlx::{PgConnection, PgPool, postgres::PgListener};
use std::{convert::Infallible, time::Duration};
use tokio::sync::broadcast;

const CHANNEL: &str = "live";

#[derive(Clone, Serialize, Deserialize)]
pub struct News {
    /// None: for everyone, because something may have been missed
    user: Option<i64>,
    notice: Option<serde_json::Value>,
}

async fn send(db: &mut PgConnection, news: &News) -> Result<()> {
    let text = serde_json::to_string(news).expect("news are plain data");
    sqlx::query("SELECT pg_notify($1, $2)").bind(CHANNEL).bind(text).execute(db).await?;
    Ok(())
}

/// The open pages of this person load their data again
pub async fn refresh(db: &mut PgConnection, user: i64) -> Result<()> {
    send(
        db,
        &News {
            user: Some(user),
            notice: None,
        },
    )
    .await
}

/// Saves a notification and shows it on the open pages of this person
pub async fn tell(db: &mut PgConnection, user: i64, kind: &str, name: &str, amount: Option<Money>, note: Option<&str>) -> Result<()> {
    sqlx::query("INSERT INTO notices (user_id, kind, name, amount, note) VALUES ($1, $2, $3, $4, $5)")
        .bind(user)
        .bind(kind)
        .bind(name)
        .bind(amount)
        .bind(note)
        .execute(&mut *db)
        .await?;
    let notice = serde_json::json!({ "kind": kind, "name": name, "amount": amount });
    send(
        db,
        &News {
            user: Some(user),
            notice: Some(notice),
        },
    )
    .await
}

pub async fn listen(db: PgPool, pages: broadcast::Sender<News>) {
    loop {
        if let Err(error) = pass_on(&db, &pages).await {
            tracing::warn!("Live news are interrupted: {error}");
        }
        tokio::time::sleep(Duration::from_secs(2)).await;
    }
}

async fn pass_on(db: &PgPool, pages: &broadcast::Sender<News>) -> sqlx::Result<()> {
    let mut listener = PgListener::connect_with(db).await?;
    listener.listen(CHANNEL).await?;
    let _ = pages.send(News { user: None, notice: None }); // something may have happened before this connection
    loop {
        match listener.try_recv().await? {
            Some(message) => {
                if let Ok(news) = serde_json::from_str(message.payload()) {
                    let _ = pages.send(news); // fails only while no page is open
                }
            }
            None => drop(pages.send(News { user: None, notice: None })), // the connection was lost for a moment
        }
    }
}

/// Stays open until the page is closed or the login ends
pub async fn events(State(app): State<App>, visitor: Visitor) -> impl IntoResponse {
    let mut news = app.pages.subscribe();
    let stream = async_stream::stream! {
        yield Ok::<_, Infallible>(Event::default().event("hello").data("{}"));
        let mut check = tokio::time::interval(Duration::from_secs(20));
        check.tick().await;
        loop {
            tokio::select! {
                received = news.recv() => match received {
                    Ok(News { user, .. }) if user.is_some_and(|id| id != visitor.user_id) => {}
                    Ok(News { notice: Some(notice), .. }) => yield Ok(Event::default().event("notice").data(notice.to_string())),
                    Err(broadcast::error::RecvError::Closed) => break,
                    Ok(_) | Err(broadcast::error::RecvError::Lagged(_)) => yield Ok(Event::default().event("refresh").data("{}")),
                },
                _ = check.tick() => match visitor.is_still_signed_in(&app.db).await {
                    Ok(false) => {
                        yield Ok(Event::default().event("refresh").data("{}")); // the next request finds out
                        break;
                    }
                    _ => yield Ok(Event::default().comment("still here")), // keeps the connection open on the way
                },
            }
        }
    };
    ([(header::CACHE_CONTROL, "no-store, no-transform")], Sse::new(stream))
}
