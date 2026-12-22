//! What the API keeps per connected user: their OAuth tokens, and their brand settings
//! (brands, colours, the brand chosen for some exercises). Exercises and sessions are read
//! from Hevy on each request.

use std::collections::HashMap;

use async_trait::async_trait;
use brand_engine::Settings;
use chrono::{DateTime, Utc};
use thiserror::Error;
use tokio::sync::Mutex;

#[derive(Debug, Clone, PartialEq)]
pub struct Tokens {
    pub access_token: String,
    pub refresh_token: String,
    pub expires_at: DateTime<Utc>,
    /// Incremented on each save, so two concurrent refreshes cannot both win.
    pub version: u64,
}

/// The user's brand settings and their version, incremented on each save.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct StoredSettings {
    pub settings: Settings,
    /// `None`: never saved.
    pub version: Option<u64>,
}

#[derive(Debug, Error)]
pub enum StoreError {
    #[error("tokens were changed by another request")]
    Conflict,
    #[error("storage failed: {0}")]
    Backend(String),
}

#[async_trait]
pub trait UserStore: Send + Sync {
    async fn tokens(&self, user_id: &str) -> Result<Option<Tokens>, StoreError>;
    /// Saves `tokens` if the stored version is still `expected_version` (`None`: no tokens yet).
    async fn save_tokens(
        &self,
        user_id: &str,
        tokens: Tokens,
        expected_version: Option<u64>,
    ) -> Result<(), StoreError>;
    async fn settings(&self, user_id: &str) -> Result<StoredSettings, StoreError>;
    /// Saves `settings` if the stored version is still `expected_version`.
    async fn save_settings(
        &self,
        user_id: &str,
        settings: &Settings,
        expected_version: Option<u64>,
    ) -> Result<(), StoreError>;
    /// Removes everything kept about the user.
    async fn delete_user(&self, user_id: &str) -> Result<(), StoreError>;
}

/// For tests and local runs: everything is lost on restart.
#[derive(Default)]
pub struct MemoryStore {
    tokens: Mutex<HashMap<String, Tokens>>,
    settings: Mutex<HashMap<String, StoredSettings>>,
}

#[async_trait]
impl UserStore for MemoryStore {
    async fn tokens(&self, user_id: &str) -> Result<Option<Tokens>, StoreError> {
        Ok(self.tokens.lock().await.get(user_id).cloned())
    }

    async fn save_tokens(
        &self,
        user_id: &str,
        tokens: Tokens,
        expected_version: Option<u64>,
    ) -> Result<(), StoreError> {
        let mut all = self.tokens.lock().await;
        if all.get(user_id).map(|t| t.version) != expected_version {
            return Err(StoreError::Conflict);
        }
        all.insert(user_id.to_owned(), tokens);
        Ok(())
    }

    async fn settings(&self, user_id: &str) -> Result<StoredSettings, StoreError> {
        Ok(self
            .settings
            .lock()
            .await
            .get(user_id)
            .cloned()
            .unwrap_or_default())
    }

    async fn save_settings(
        &self,
        user_id: &str,
        settings: &Settings,
        expected_version: Option<u64>,
    ) -> Result<(), StoreError> {
        let mut all = self.settings.lock().await;
        let stored = all.entry(user_id.to_owned()).or_default();
        if stored.version != expected_version {
            return Err(StoreError::Conflict);
        }
        *stored = StoredSettings {
            settings: settings.clone(),
            version: Some(expected_version.map_or(1, |v| v + 1)),
        };
        Ok(())
    }

    async fn delete_user(&self, user_id: &str) -> Result<(), StoreError> {
        self.tokens.lock().await.remove(user_id);
        self.settings.lock().await.remove(user_id);
        Ok(())
    }
}
