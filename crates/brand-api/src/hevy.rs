//! Client for Hevy's OAuth endpoints and the parts of the public API this app reads.

use std::time::Duration;

use brand_engine::{ExerciseTemplate, HistorySet};
use futures_util::future::try_join_all;
use reqwest::{Response, StatusCode, Url, header};
use serde::Deserialize;
use serde::de::DeserializeOwned;
use thiserror::Error;

/// Largest page size the API accepts for exercise templates.
const TEMPLATES_PAGE_SIZE: u32 = 100;
/// Pages asked for at the same time: quick, and easy on Hevy.
const PAGES_AT_ONCE: usize = 4;
/// Without an answer after this long, a request has failed.
const REQUEST_TIMEOUT: Duration = Duration::from_secs(8);
const ATTEMPTS: u32 = 3;
const FIRST_RETRY_WAIT: Duration = Duration::from_millis(400);
/// Never wait longer than this, whatever Hevy's `Retry-After` says.
const MAX_RETRY_WAIT: Duration = Duration::from_secs(4);

#[derive(Debug, Error)]
pub enum HevyError {
    #[error("Hevy request failed: {0}")]
    Http(#[from] reqwest::Error),
    #[error("Hevy refused the credentials")]
    Unauthorized,
    #[error("Hevy rate limit reached")]
    RateLimited,
    #[error("Hevy answered {0}")]
    Status(StatusCode),
}

/// Response of the token endpoint, for both the code exchange and a refresh.
#[derive(Debug, Clone, Deserialize)]
pub struct TokenGrant {
    pub access_token: String,
    pub refresh_token: String,
    /// Seconds.
    pub expires_in: i64,
    /// Only on the code exchange.
    #[serde(default)]
    pub user_id: Option<String>,
}

#[derive(Deserialize)]
struct TemplatePage {
    page_count: u32,
    exercise_templates: Vec<ExerciseTemplate>,
}

#[derive(Deserialize)]
struct ExerciseHistory {
    exercise_history: Vec<HistorySet>,
}

#[derive(Clone)]
pub struct HevyClient {
    http: reqwest::Client,
    api_url: String,
    auth_url: String,
    client_id: String,
    client_secret: String,
}

impl HevyClient {
    pub fn new(api_url: &str, auth_url: &str, client_id: &str, client_secret: &str) -> Self {
        Self {
            http: reqwest::Client::builder()
                .timeout(REQUEST_TIMEOUT)
                .build()
                .expect("a TLS backend"),
            api_url: api_url.trim_end_matches('/').to_owned(),
            auth_url: auth_url.trim_end_matches('/').to_owned(),
            client_id: client_id.to_owned(),
            client_secret: client_secret.to_owned(),
        }
    }

    /// Where to send the user to connect their Hevy account.
    pub fn authorize_url(&self, redirect_uri: &str, state: &str) -> String {
        let base = format!("{}/oauth/authorize", self.auth_url);
        let params = [
            ("client_id", self.client_id.as_str()),
            ("redirect_uri", redirect_uri),
            ("state", state),
        ];
        Url::parse_with_params(&base, params)
            .expect("valid Hevy auth URL")
            .into()
    }

    pub async fn exchange_code(&self, code: &str) -> Result<TokenGrant, HevyError> {
        self.token(&[("grant_type", "authorization_code"), ("code", code)])
            .await
    }

    /// Each refresh token works once: the grant carries the next one.
    pub async fn refresh(&self, refresh_token: &str) -> Result<TokenGrant, HevyError> {
        self.token(&[
            ("grant_type", "refresh_token"),
            ("refresh_token", refresh_token),
        ])
        .await
    }

    /// Every exercise the user can pick, built-in and custom. The first page says how many
    /// pages there are; the others follow, a few at a time.
    pub async fn templates(&self, access_token: &str) -> Result<Vec<ExerciseTemplate>, HevyError> {
        let first = self.templates_page(access_token, 1).await?;
        let mut templates = first.exercise_templates;
        let others: Vec<u32> = (2..=first.page_count).collect();
        for batch in others.chunks(PAGES_AT_ONCE) {
            let pages = batch
                .iter()
                .map(|&page| self.templates_page(access_token, page));
            for page in try_join_all(pages).await? {
                templates.extend(page.exercise_templates);
            }
        }
        Ok(templates)
    }

    /// Every set ever logged on one exercise, warm-ups included.
    pub async fn exercise_history(
        &self,
        access_token: &str,
        template_id: &str,
    ) -> Result<Vec<HistorySet>, HevyError> {
        let mut url = Url::parse(&format!("{}/v1/exercise_history/", self.api_url))
            .expect("valid Hevy API URL");
        url.path_segments_mut()
            .expect("an absolute URL")
            .pop_if_empty()
            .push(template_id);
        let response = send_patiently(self.http.get(url).bearer_auth(access_token)).await?;
        // An exercise never logged may have no history at all.
        if response.status() == StatusCode::NOT_FOUND {
            return Ok(Vec::new());
        }
        let history: ExerciseHistory = parse(response).await?;
        Ok(history.exercise_history)
    }

    async fn templates_page(
        &self,
        access_token: &str,
        page: u32,
    ) -> Result<TemplatePage, HevyError> {
        let request = self
            .http
            .get(format!("{}/v1/exercise_templates", self.api_url))
            .bearer_auth(access_token)
            .query(&[("page", page), ("pageSize", TEMPLATES_PAGE_SIZE)]);
        let response = send_patiently(request).await?;
        // Hevy answers 404 for a page past the last one.
        if response.status() == StatusCode::NOT_FOUND {
            return Ok(TemplatePage {
                page_count: 0,
                exercise_templates: Vec::new(),
            });
        }
        parse(response).await
    }

    async fn token(&self, grant: &[(&str, &str)]) -> Result<TokenGrant, HevyError> {
        let credentials = [
            ("client_id", self.client_id.as_str()),
            ("client_secret", self.client_secret.as_str()),
        ];
        let form: Vec<_> = grant.iter().chain(&credentials).collect();
        let response = self
            .http
            .post(format!("{}/api/token", self.auth_url))
            .form(&form)
            .send()
            .await?;
        parse(response).await
    }
}

/// Sends a read again when Hevy is busy, failing or out of reach for a moment.
async fn send_patiently(request: reqwest::RequestBuilder) -> Result<Response, HevyError> {
    let mut wait = FIRST_RETRY_WAIT;
    for _ in 1..ATTEMPTS {
        let attempt = request.try_clone().expect("a request without a body");
        match attempt.send().await {
            Ok(response) if is_temporary(response.status()) => {
                tokio::time::sleep(retry_after(&response).unwrap_or(wait)).await;
            }
            Err(error) if error.is_timeout() || error.is_connect() => {
                tokio::time::sleep(wait).await;
            }
            other => return Ok(other?),
        }
        wait *= 2;
    }
    Ok(request.send().await?)
}

fn is_temporary(status: StatusCode) -> bool {
    status == StatusCode::TOO_MANY_REQUESTS || status.is_server_error()
}

/// How long Hevy asks to wait, if it says so in seconds.
fn retry_after(response: &Response) -> Option<Duration> {
    let seconds = response.headers().get(header::RETRY_AFTER)?;
    let seconds = seconds.to_str().ok()?.parse().ok()?;
    Some(Duration::from_secs(seconds).min(MAX_RETRY_WAIT))
}

async fn parse<T: DeserializeOwned>(response: Response) -> Result<T, HevyError> {
    match response.status() {
        status if status.is_success() => Ok(response.json().await?),
        // The token endpoint answers 400 (invalid_grant) for a used or expired code or refresh token.
        StatusCode::UNAUTHORIZED | StatusCode::FORBIDDEN | StatusCode::BAD_REQUEST => {
            Err(HevyError::Unauthorized)
        }
        StatusCode::TOO_MANY_REQUESTS => Err(HevyError::RateLimited),
        status => Err(HevyError::Status(status)),
    }
}
