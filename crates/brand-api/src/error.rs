use axum::Json;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use serde_json::json;
use thiserror::Error;

use crate::hevy::HevyError;
use crate::store::StoreError;

#[derive(Debug, Error)]
pub enum ApiError {
    #[error("no Hevy account connected")]
    NotConnected,
    #[error("{0}")]
    BadRequest(&'static str),
    #[error("{0}")]
    NotFound(&'static str),
    #[error(transparent)]
    Hevy(#[from] HevyError),
    #[error(transparent)]
    Store(#[from] StoreError),
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        let (status, code, message) = match &self {
            Self::NotConnected | Self::Hevy(HevyError::Unauthorized) => (
                StatusCode::UNAUTHORIZED,
                "not_connected",
                "no Hevy account connected",
            ),
            Self::BadRequest(message) => (StatusCode::BAD_REQUEST, "bad_request", *message),
            Self::NotFound(message) => (StatusCode::NOT_FOUND, "not_found", *message),
            Self::Hevy(HevyError::RateLimited) => (
                StatusCode::SERVICE_UNAVAILABLE,
                "hevy_rate_limited",
                "Hevy asks to slow down, try again in a minute",
            ),
            Self::Hevy(_) => (
                StatusCode::BAD_GATEWAY,
                "hevy_unavailable",
                "Hevy did not answer as expected",
            ),
            Self::Store(_) => (
                StatusCode::INTERNAL_SERVER_ERROR,
                "storage_failed",
                "something went wrong on our side",
            ),
        };
        // Details stay in the logs: they can name internals.
        if status.is_server_error() {
            tracing::error!(error = %self, "request failed");
        }
        (status, Json(json!({ "error": code, "message": message }))).into_response()
    }
}
