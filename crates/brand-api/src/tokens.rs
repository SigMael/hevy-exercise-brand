//! Keeps the user's OAuth tokens fresh.

use std::sync::Arc;

use chrono::{Duration, Utc};
use tokio::sync::Mutex;

use crate::AppState;
use crate::error::ApiError;
use crate::hevy::HevyError;
use crate::store::{StoreError, Tokens};

/// Refreshed this long before they expire, so a request never starts with a dying token.
const REFRESH_MARGIN: Duration = Duration::minutes(2);

/// A valid access token for the user, refreshing it when it is about to expire.
pub async fn access_token(state: &AppState, user_id: &str) -> Result<String, ApiError> {
    let tokens = state
        .store
        .tokens(user_id)
        .await?
        .ok_or(ApiError::NotConnected)?;
    if !expires_soon(&tokens) {
        return Ok(tokens.access_token);
    }
    let lock = user_lock(state, user_id).await;
    let _guard = lock.lock().await;
    // Another request may have refreshed while this one waited.
    let tokens = state
        .store
        .tokens(user_id)
        .await?
        .ok_or(ApiError::NotConnected)?;
    if !expires_soon(&tokens) {
        return Ok(tokens.access_token);
    }
    let grant = match state.hevy.refresh(&tokens.refresh_token).await {
        Ok(grant) => grant,
        Err(HevyError::Unauthorized) => {
            return tokens_refreshed_elsewhere(state, user_id, &tokens).await;
        }
        Err(error) => return Err(error.into()),
    };
    let refreshed = Tokens {
        access_token: grant.access_token,
        refresh_token: grant.refresh_token,
        expires_at: Utc::now() + Duration::seconds(grant.expires_in),
        version: tokens.version + 1,
    };
    let access = refreshed.access_token.clone();
    match state
        .store
        .save_tokens(user_id, refreshed, Some(tokens.version))
        .await
    {
        Ok(()) => Ok(access),
        // Another instance saved its own refresh first: use the stored tokens.
        Err(StoreError::Conflict) => Ok(state
            .store
            .tokens(user_id)
            .await?
            .ok_or(ApiError::NotConnected)?
            .access_token),
        Err(error) => Err(error.into()),
    }
}

/// Hevy refused the refresh token. Another instance may have used it first and saved new
/// tokens: then use those. Otherwise the user revoked the app and must connect again.
async fn tokens_refreshed_elsewhere(
    state: &AppState,
    user_id: &str,
    used: &Tokens,
) -> Result<String, ApiError> {
    match state.store.tokens(user_id).await? {
        Some(tokens) if tokens.version != used.version && !expires_soon(&tokens) => {
            Ok(tokens.access_token)
        }
        _ => Err(ApiError::NotConnected),
    }
}

async fn user_lock(state: &AppState, user_id: &str) -> Arc<Mutex<()>> {
    state
        .refresh_locks
        .lock()
        .await
        .entry(user_id.to_owned())
        .or_default()
        .clone()
}

fn expires_soon(tokens: &Tokens) -> bool {
    tokens.expires_at - REFRESH_MARGIN <= Utc::now()
}
