//! Reading and changing the user's brand settings, which other requests may change too.

use brand_engine::Settings;

use crate::AppState;
use crate::error::ApiError;
use crate::store::{StoreError, StoredSettings};

const ATTEMPTS: usize = 3;

pub async fn load(state: &AppState, user_id: &str) -> Result<StoredSettings, ApiError> {
    Ok(state.store.settings(user_id).await?)
}

/// Applies `change` to the latest settings and saves them, again if another request saved
/// in between. `change` says whether there is anything to save.
pub async fn update<T>(
    state: &AppState,
    user_id: &str,
    mut change: impl FnMut(&mut Settings) -> Result<(bool, T), ApiError>,
) -> Result<(Settings, T), ApiError> {
    for _ in 0..ATTEMPTS {
        let StoredSettings {
            mut settings,
            version,
        } = load(state, user_id).await?;
        let (changed, result) = change(&mut settings)?;
        if !changed {
            return Ok((settings, result));
        }
        match state.store.save_settings(user_id, &settings, version).await {
            Ok(()) => return Ok((settings, result)),
            Err(StoreError::Conflict) => continue,
            Err(error) => return Err(error.into()),
        }
    }
    Err(StoreError::Conflict.into())
}

/// Gives a colour to the brands met for the first time, most used first. Losing this save
/// to a concurrent request is harmless: the colours are given again next time.
pub async fn welcome(
    state: &AppState,
    user_id: &str,
    stored: &mut StoredSettings,
    met: &[(String, String)],
) -> Result<(), ApiError> {
    let mut settings = stored.settings.clone();
    if !settings.welcome(met.iter().map(|(id, name)| (id.as_str(), name.as_str()))) {
        return Ok(());
    }
    match state
        .store
        .save_settings(user_id, &settings, stored.version)
        .await
    {
        Ok(()) => {
            stored.settings = settings;
            stored.version = Some(stored.version.map_or(1, |v| v + 1));
        }
        Err(StoreError::Conflict) => {
            *stored = load(state, user_id).await?;
            stored
                .settings
                .welcome(met.iter().map(|(id, name)| (id.as_str(), name.as_str())));
        }
        Err(error) => return Err(error.into()),
    }
    Ok(())
}
