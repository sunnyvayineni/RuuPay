use axum::{
    Json,
    extract::{FromRequest, rejection::JsonRejection},
    http::StatusCode,
    response::{IntoResponse, Response},
};
use serde_json::json;

#[derive(Debug)]
pub enum AppError {
    /// A clear no, with the reason for the user. Nothing was changed.
    Refused(String),
    SignedOut,
    NotFound,
    /// Too many wrong attempts. Contains the minutes to wait.
    Paused(i64),
    /// The result is unknown to the caller. Trying again with the same key is safe.
    Trouble(String),
}

pub type Result<T> = std::result::Result<T, AppError>;

pub fn refused<T>(reason: impl Into<String>) -> Result<T> {
    Err(AppError::Refused(reason.into()))
}

impl From<sqlx::Error> for AppError {
    fn from(error: sqlx::Error) -> Self {
        AppError::Trouble(error.to_string())
    }
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let (status, text) = match self {
            AppError::Refused(reason) => (StatusCode::BAD_REQUEST, reason),
            AppError::SignedOut => (StatusCode::UNAUTHORIZED, "Please sign in again.".into()),
            AppError::NotFound => (StatusCode::NOT_FOUND, "Not found".into()),
            AppError::Paused(minutes) => {
                let unit = if minutes == 1 { "minute" } else { "minutes" };
                (
                    StatusCode::TOO_MANY_REQUESTS,
                    format!("Too many wrong attempts. Try again in {minutes} {unit}."),
                )
            }
            AppError::Trouble(detail) => {
                tracing::error!("{detail}");
                (StatusCode::SERVICE_UNAVAILABLE, "Something went wrong on our side. Please try again.".into())
            }
        };
        (status, Json(json!({ "error": text }))).into_response()
    }
}

/// Like `axum::Json`, but wrong input gets an answer in our own form
#[derive(FromRequest)]
#[from_request(via(Json), rejection(AppError))]
pub struct Body<T>(pub T);

impl From<JsonRejection> for AppError {
    fn from(rejection: JsonRejection) -> Self {
        tracing::debug!("{rejection}");
        AppError::Refused("Please check the details and try again.".into())
    }
}
