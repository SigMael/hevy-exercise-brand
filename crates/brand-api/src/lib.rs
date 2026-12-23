//! HTTP API of Exercise Brand: connects a Hevy account with OAuth and finds the exercises
//! the user duplicated once per machine brand.
//!
//! - `GET /auth/login`, `GET /auth/callback`, `POST /auth/logout`: Hevy OAuth and session.
//! - `GET /api/duplicates`: the user's brand duplicates, read live from Hevy, never stored.
//! - `GET /api/groups/{key}/history`: one duplicated movement's sessions, machine by machine.
//! - `/api/brands` and `/api/exercises/{id}/brand`: the user's brands, their colours, and the
//!   brand of each exercise (see `brands`).
//! - `PUT /api/exercises/{id}/setup`, `PUT /api/sessions/{w}/{t}/sides`: machine setups and
//!   sets done on one side, which Hevy does not record.
//! - `DELETE /api/me`: forgets the user (their tokens and settings).
//!
//! Nothing is ever written to Hevy.

mod auth;
mod brands;
mod config;
mod duplicates;
mod dynamo;
mod error;
mod hevy;
mod history;
mod settings;
mod store;
mod tokens;

use std::collections::HashMap;
use std::sync::Arc;

use axum::Router;
use axum::extract::{FromRef, Request, State};
use axum::http::StatusCode;
use axum::middleware::{self, Next};
use axum::response::{IntoResponse, Response};
use axum::routing::{delete, get, patch, post, put};
use axum_extra::extract::cookie::Key;
use brand_engine::Catalog;
use tokio::sync::Mutex;

pub use brands::Brands;
pub use config::{Config, ConfigError, PARAMETER_NAMES, from_ssm};
pub use duplicates::Duplicates;
pub use dynamo::DynamoStore;
pub use hevy::HevyClient;
pub use history::GroupHistory;
pub use store::{MemoryStore, StoreError, StoredSettings, Tokens, UserStore};

#[derive(Clone)]
pub struct AppState {
    pub config: Arc<Config>,
    pub hevy: HevyClient,
    pub store: Arc<dyn UserStore>,
    pub catalog: Arc<Catalog>,
    /// One refresh at a time per user: a refresh token works only once.
    refresh_locks: Arc<Mutex<HashMap<String, Arc<Mutex<()>>>>>,
}

impl AppState {
    pub fn new(config: Config, store: Arc<dyn UserStore>) -> Self {
        let hevy = HevyClient::new(
            &config.hevy_api_url,
            &config.hevy_auth_url,
            &config.client_id,
            &config.client_secret,
        );
        Self {
            config: Arc::new(config),
            hevy,
            store,
            catalog: Arc::new(Catalog::built_in()),
            refresh_locks: Arc::default(),
        }
    }
}

impl FromRef<AppState> for Key {
    fn from_ref(state: &AppState) -> Self {
        state.config.cookie_key.clone()
    }
}

pub fn router(state: AppState) -> Router {
    Router::new()
        .route("/auth/login", get(auth::login))
        .route("/auth/callback", get(auth::callback))
        .route("/auth/logout", post(auth::logout))
        .route("/api/duplicates", get(duplicates::duplicates))
        .route("/api/groups/{key}/history", get(history::history))
        .route("/api/brands", get(brands::list).post(brands::create))
        .route(
            "/api/brands/{id}",
            patch(brands::change).delete(brands::remove),
        )
        .route("/api/suggestions/ignored", post(brands::ignore_suggestion))
        .route("/api/exercises/{id}/setup", put(brands::set_setup))
        .route(
            "/api/sessions/{workout_id}/{template_id}/sides",
            put(brands::mark_sides),
        )
        .route(
            "/api/exercises/{id}/brand",
            put(brands::choose).delete(brands::unchoose),
        )
        .route("/api/me", delete(auth::forget_me))
        .layer(middleware::from_fn_with_state(
            state.clone(),
            only_through_cloudfront,
        ))
        .with_state(state)
}

/// On AWS, refuses requests that did not come through CloudFront, which adds a secret header.
async fn only_through_cloudfront(
    State(state): State<AppState>,
    request: Request,
    next: Next,
) -> Response {
    if let Some(expected) = &state.config.origin_secret {
        let received = request
            .headers()
            .get("x-origin-verify")
            .map(|value| value.as_bytes())
            .unwrap_or_default();
        if !same_bytes(received, expected.as_bytes()) {
            return StatusCode::FORBIDDEN.into_response();
        }
    }
    next.run(request).await
}

/// Comparison whose duration does not depend on where the inputs differ.
fn same_bytes(a: &[u8], b: &[u8]) -> bool {
    a.len() == b.len() && a.iter().zip(b).fold(0u8, |diff, (x, y)| diff | (x ^ y)) == 0
}
