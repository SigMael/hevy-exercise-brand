//! `GET /api/duplicates`: the exercises the user duplicated once per machine brand, read
//! live from Hevy and never stored.

use std::collections::BTreeMap;

use axum::Json;
use axum::extract::State;
use axum_extra::extract::SignedCookieJar;
use brand_engine::{BrandGroup, Catalog, ExerciseTemplate, group_by_brand, parse_title};
use serde::Serialize;

use crate::AppState;
use crate::auth::session_user;
use crate::error::ApiError;
use crate::tokens::access_token;

#[derive(Debug, Serialize)]
pub struct Duplicates {
    /// All the user's custom exercises.
    pub custom_exercises: usize,
    /// Custom exercises with a brand in their title.
    pub branded_exercises: usize,
    /// Brands found, most used first.
    pub brands: Vec<BrandCount>,
    /// Movements done on several brands' machines, largest groups first.
    pub groups: Vec<BrandGroup>,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
pub struct BrandCount {
    pub id: String,
    pub name: String,
    pub exercises: usize,
}

pub async fn duplicates(
    State(state): State<AppState>,
    jar: SignedCookieJar,
) -> Result<Json<Duplicates>, ApiError> {
    let user_id = session_user(&jar)?;
    let token = access_token(&state, &user_id).await?;
    let templates = state.hevy.templates(&token).await?;
    Ok(Json(build(&templates, &state.catalog)))
}

pub fn build(templates: &[ExerciseTemplate], catalog: &Catalog) -> Duplicates {
    let custom: Vec<&ExerciseTemplate> = templates.iter().filter(|t| t.is_custom).collect();
    let mut brands: BTreeMap<String, BrandCount> = BTreeMap::new();
    for template in &custom {
        if let Some(brand) = parse_title(&template.title, catalog).brand {
            brands
                .entry(brand.brand_id.clone())
                .or_insert_with(|| BrandCount {
                    id: brand.brand_id,
                    name: brand.brand_name,
                    exercises: 0,
                })
                .exercises += 1;
        }
    }
    let branded_exercises = brands.values().map(|b| b.exercises).sum();
    let mut brands: Vec<BrandCount> = brands.into_values().collect();
    brands.sort_by(|a, b| {
        b.exercises
            .cmp(&a.exercises)
            .then_with(|| a.name.cmp(&b.name))
    });

    Duplicates {
        custom_exercises: custom.len(),
        branded_exercises,
        brands,
        groups: group_by_brand(templates, catalog),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn template(id: &str, title: &str, is_custom: bool) -> ExerciseTemplate {
        ExerciseTemplate {
            id: id.into(),
            title: title.into(),
            is_custom,
            thumbnail_url: None,
        }
    }

    #[test]
    fn counts_custom_and_branded_exercises_per_brand() {
        let templates = [
            template("std", "Chest Press (Machine)", false),
            template("1", "Chest Press (Nautilus)", true),
            template("2", "Leg Curl (Nautilus)", true),
            template("3", "Leg Curl Matrix", true),
            template("4", "Cable Fly", true),
        ];
        let result = build(&templates, &Catalog::built_in());

        assert_eq!(result.custom_exercises, 4);
        assert_eq!(result.branded_exercises, 3);
        let brands: Vec<(&str, usize)> = result
            .brands
            .iter()
            .map(|b| (b.id.as_str(), b.exercises))
            .collect();
        assert_eq!(brands, [("nautilus", 2), ("matrix", 1)]);
        assert_eq!(result.groups.len(), 2);
    }
}
