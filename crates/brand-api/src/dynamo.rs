//! The user store on DynamoDB: one table, keys `pk` / `sk`, everything about a user in the
//! partition `USER#<hevy user id>`: `TOKENS`, the OAuth tokens, and `SETTINGS`, the brand
//! settings as JSON. Each has a version and is saved only if the version did not change.

use std::collections::HashMap;

use async_trait::async_trait;
use aws_sdk_dynamodb::Client;
use aws_sdk_dynamodb::error::DisplayErrorContext;
use aws_sdk_dynamodb::types::AttributeValue;
use chrono::{DateTime, Utc};

use brand_engine::Settings;

use crate::store::{StoreError, StoredSettings, Tokens, UserStore};

const TOKENS: &str = "TOKENS";
const SETTINGS: &str = "SETTINGS";

pub struct DynamoStore {
    client: Client,
    table: String,
}

type Item = HashMap<String, AttributeValue>;

impl DynamoStore {
    pub fn new(client: Client, table: impl Into<String>) -> Self {
        Self {
            client,
            table: table.into(),
        }
    }

    /// Sort keys of all the user's items.
    async fn sort_keys(&self, user_id: &str) -> Result<Vec<String>, StoreError> {
        let items = self
            .client
            .query()
            .table_name(&self.table)
            .consistent_read(true)
            .key_condition_expression("pk = :pk")
            .expression_attribute_values(":pk", s(&partition(user_id)))
            .projection_expression("sk")
            .into_paginator()
            .items()
            .send()
            .collect::<Result<Vec<_>, _>>()
            .await
            .map_err(backend)?;
        items
            .iter()
            .map(|item| text(item, "sk").map(str::to_owned))
            .collect()
    }
}

#[async_trait]
impl UserStore for DynamoStore {
    async fn tokens(&self, user_id: &str) -> Result<Option<Tokens>, StoreError> {
        let output = self
            .client
            .get_item()
            .table_name(&self.table)
            .consistent_read(true)
            .set_key(Some(key(user_id, TOKENS)))
            .send()
            .await
            .map_err(backend)?;
        output.item.map(|item| tokens_of(&item)).transpose()
    }

    async fn save_tokens(
        &self,
        user_id: &str,
        tokens: Tokens,
        expected_version: Option<u64>,
    ) -> Result<(), StoreError> {
        let mut item = key(user_id, TOKENS);
        item.insert("access_token".into(), s(&tokens.access_token));
        item.insert("refresh_token".into(), s(&tokens.refresh_token));
        item.insert("expires_at".into(), s(&tokens.expires_at.to_rfc3339()));
        item.insert("version".into(), n(tokens.version));
        let put = self
            .client
            .put_item()
            .table_name(&self.table)
            .set_item(Some(item));
        conditional_put(put, expected_version).await
    }

    async fn settings(&self, user_id: &str) -> Result<StoredSettings, StoreError> {
        let output = self
            .client
            .get_item()
            .table_name(&self.table)
            .consistent_read(true)
            .set_key(Some(key(user_id, SETTINGS)))
            .send()
            .await
            .map_err(backend)?;
        let Some(item) = output.item else {
            return Ok(StoredSettings::default());
        };
        Ok(StoredSettings {
            settings: serde_json::from_str(text(&item, "data")?).map_err(backend)?,
            version: Some(version_of(&item)?),
        })
    }

    async fn save_settings(
        &self,
        user_id: &str,
        settings: &Settings,
        expected_version: Option<u64>,
    ) -> Result<(), StoreError> {
        let mut item = key(user_id, SETTINGS);
        item.insert(
            "data".into(),
            s(&serde_json::to_string(settings).map_err(backend)?),
        );
        item.insert("version".into(), n(expected_version.map_or(1, |v| v + 1)));
        let put = self
            .client
            .put_item()
            .table_name(&self.table)
            .set_item(Some(item));
        conditional_put(put, expected_version).await
    }

    async fn delete_user(&self, user_id: &str) -> Result<(), StoreError> {
        for sort_key in self.sort_keys(user_id).await? {
            self.client
                .delete_item()
                .table_name(&self.table)
                .set_key(Some(key(user_id, &sort_key)))
                .send()
                .await
                .map_err(backend)?;
        }
        Ok(())
    }
}

/// Puts the item only if no item is there yet (`None`) or its version is `expected_version`.
async fn conditional_put(
    put: aws_sdk_dynamodb::operation::put_item::builders::PutItemFluentBuilder,
    expected_version: Option<u64>,
) -> Result<(), StoreError> {
    let put = match expected_version {
        None => put.condition_expression("attribute_not_exists(pk)"),
        Some(version) => put
            .condition_expression("version = :expected")
            .expression_attribute_values(":expected", n(version)),
    };
    match put.send().await {
        Ok(_) => Ok(()),
        Err(error)
            if error
                .as_service_error()
                .is_some_and(|e| e.is_conditional_check_failed_exception()) =>
        {
            Err(StoreError::Conflict)
        }
        Err(error) => Err(backend(error)),
    }
}

fn version_of(item: &Item) -> Result<u64, StoreError> {
    item.get("version")
        .and_then(|value| value.as_n().ok())
        .and_then(|value| value.parse().ok())
        .ok_or_else(|| StoreError::Backend("attribute `version` missing".to_owned()))
}

fn partition(user_id: &str) -> String {
    format!("USER#{user_id}")
}

fn key(user_id: &str, sort_key: &str) -> Item {
    HashMap::from([
        ("pk".to_owned(), s(&partition(user_id))),
        ("sk".to_owned(), s(sort_key)),
    ])
}

fn s(value: &str) -> AttributeValue {
    AttributeValue::S(value.to_owned())
}

fn n(value: u64) -> AttributeValue {
    AttributeValue::N(value.to_string())
}

fn text<'a>(item: &'a Item, name: &str) -> Result<&'a str, StoreError> {
    item.get(name)
        .and_then(|value| value.as_s().ok())
        .map(String::as_str)
        .ok_or_else(|| StoreError::Backend(format!("attribute `{name}` missing")))
}

fn tokens_of(item: &Item) -> Result<Tokens, StoreError> {
    let version = version_of(item)?;
    let expires_at = DateTime::parse_from_rfc3339(text(item, "expires_at")?)
        .map_err(backend)?
        .with_timezone(&Utc);
    Ok(Tokens {
        access_token: text(item, "access_token")?.to_owned(),
        refresh_token: text(item, "refresh_token")?.to_owned(),
        expires_at,
        version,
    })
}

fn backend<E: std::error::Error>(error: E) -> StoreError {
    StoreError::Backend(DisplayErrorContext(error).to_string())
}
