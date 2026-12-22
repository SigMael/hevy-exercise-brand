//! The subset of Hevy API payloads the engine reads (`GET /v1/exercise_templates`).

use serde::Deserialize;

#[derive(Debug, Clone, Deserialize)]
pub struct ExerciseTemplate {
    pub id: String,
    pub title: String,
    #[serde(default)]
    pub is_custom: bool,
    /// Picture of a built-in exercise, served by Hevy.
    #[serde(default)]
    pub thumbnail_url: Option<String>,
}

/// One page of `GET /v1/exercise_templates`.
#[derive(Debug, Clone, Deserialize)]
pub struct ExerciseTemplatePage {
    pub page: u32,
    pub page_count: u32,
    pub exercise_templates: Vec<ExerciseTemplate>,
}
