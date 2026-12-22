//! What the API keeps per connected user: their OAuth tokens, nothing else. Exercises are
//! read from Hevy on each request.

use std::collections::HashMap;

use async_trait::async_trait;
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
    /// Removes everything kept about the user.
    async fn delete_user(&self, user_id: &str) -> Result<(), StoreError>;
}

/// For tests and local runs: everything is lost on restart.
#[derive(Default)]
pub struct MemoryStore {
    tokens: Mutex<HashMap<String, Tokens>>,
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

    async fn delete_user(&self, user_id: &str) -> Result<(), StoreError> {
        self.tokens.lock().await.remove(user_id);
        Ok(())
    }
}
