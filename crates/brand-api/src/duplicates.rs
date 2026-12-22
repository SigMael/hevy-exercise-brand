//! `GET /api/duplicates`: the exercises the user duplicated once per machine brand, read
//! live from Hevy and never stored. The user's own brands and choices are taken into account.

use std::collections::BTreeMap;

use axum::Json;
use axum::extract::State;
use axum_extra::extract::SignedCookieJar;
use brand_engine::{
    BrandGroup, BrandMatch, Catalog, ExerciseTemplate, Settings, group_by_brand, parse_title_with,
};
use serde::Serialize;

use crate::AppState;
use crate::auth::session_user;
use crate::error::ApiError;
use crate::settings;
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
    /// Colour slot of each brand, by brand id: a brand keeps its colour everywhere.
    pub colors: BTreeMap<String, u8>,
    /// Every brand an exercise can be given, by name.
    pub known: Vec<KnownBrand>,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
pub struct KnownBrand {
    pub id: String,
    pub name: String,
}

/// The brands of `catalog`, by name.
pub fn known_brands(catalog: &Catalog) -> Vec<KnownBrand> {
    let mut known: Vec<KnownBrand> = catalog
        .brands()
        .iter()
        .map(|b| KnownBrand {
            id: b.id.clone(),
            name: b.name.clone(),
        })
        .collect();
    known.sort_by_key(|b| b.name.to_lowercase());
    known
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
    let (templates, mut stored) = tokio::try_join!(
        async { Ok::<_, ApiError>(state.hevy.templates(&token).await?) },
        settings::load(&state, &user_id),
    )?;
    let mut result = build(&templates, &state.catalog, &stored.settings);
    let met: Vec<(String, String)> = result
        .brands
        .iter()
        .map(|b| (b.id.clone(), b.name.clone()))
        .collect();
    settings::welcome(&state, &user_id, &mut stored, &met).await?;
    result.colors = stored.settings.colors();
    Ok(Json(result))
}

/// Each custom exercise with its brand: the user's choice, or else the one in its title.
pub fn custom_brands<'a>(
    templates: &'a [ExerciseTemplate],
    catalog: &Catalog,
    settings: &Settings,
) -> Vec<(&'a ExerciseTemplate, Option<BrandMatch>)> {
    templates
        .iter()
        .filter(|t| t.is_custom)
        .map(|t| {
            let choice = settings.choices.get(&t.id);
            (t, parse_title_with(&t.title, catalog, choice).brand)
        })
        .collect()
}

/// Without colours: they are given once the brands are known.
pub fn build(
    templates: &[ExerciseTemplate],
    built_in: &Catalog,
    settings: &Settings,
) -> Duplicates {
    let catalog = settings.catalog(built_in);
    let custom = custom_brands(templates, &catalog, settings);
    let mut brands: BTreeMap<String, BrandCount> = BTreeMap::new();
    for (_, brand) in &custom {
        if let Some(brand) = brand.clone() {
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
        groups: group_by_brand(templates, &catalog, &settings.choices),
        colors: BTreeMap::new(),
        known: known_brands(&catalog),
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
        let result = build(&templates, &Catalog::built_in(), &Settings::default());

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
