//! The user's brands: which exercise has which brand, brands to create, and changes.
//!
//! - `GET /api/brands`: brands with their exercises, suggested new brands, exercises with none.
//! - `POST /api/brands`: creates a brand, optionally given to some exercises.
//! - `PATCH /api/brands/{id}`, `DELETE /api/brands/{id}`: renames, recolours, forgets.
//! - `POST /api/suggestions/ignored`: stops suggesting a word as a brand.
//! - `PUT /api/exercises/{id}/setup`: how a machine is set up (seat, back rest...).
//! - `PUT /api/sessions/{workout_id}/{template_id}/sides`: sets done on one side.
//! - `PUT /api/exercises/{id}/brand`: the brand of one exercise, or none;
//!   `DELETE` gives the title its say again.
//!
//! Titles are read live from Hevy and never stored; only ids and brands are.

use std::collections::BTreeMap;

use axum::Json;
use axum::extract::{Path, State};
use axum::http::StatusCode;
use axum::response::IntoResponse;
use axum_extra::extract::SignedCookieJar;
use brand_engine::{
    BrandChanges, BrandChoice, Catalog, ExerciseTemplate, Settings, SetupField, Side,
    suggest_brands,
};
use serde::{Deserialize, Serialize};

use crate::AppState;
use crate::auth::session_user;
use crate::duplicates::{KnownBrand, custom_brands, known_brands};
use crate::error::ApiError;
use crate::settings;
use crate::tokens::access_token;

/// More choices than anyone has exercises: a bound on what one user can store.
const MAX_CHOICES: usize = 3000;
const MAX_LINE_CHARS: usize = 40;
const MAX_ID_CHARS: usize = 64;

#[derive(Debug, Serialize)]
pub struct Brands {
    /// Brands with exercises, or set up by the user; most exercises first.
    pub brands: Vec<BrandEntry>,
    /// Every brand an exercise can be given, by name.
    pub known: Vec<KnownBrand>,
    /// Words that look like brands in several titles; most exercises first.
    pub suggestions: Vec<Suggestion>,
    /// Custom exercises with no brand, by title.
    pub unbranded: Vec<ExerciseRef>,
}

#[derive(Debug, Serialize)]
pub struct BrandEntry {
    pub id: String,
    pub name: String,
    pub color: Option<u8>,
    /// Created by the user.
    pub custom: bool,
    /// Spellings the user added.
    pub aliases: Vec<String>,
    pub exercises: Vec<ExerciseRef>,
}

#[derive(Debug, Serialize)]
pub struct Suggestion {
    pub name: String,
    pub exercises: Vec<ExerciseRef>,
}

#[derive(Debug, Serialize)]
pub struct ExerciseRef {
    pub template_id: String,
    pub title: String,
    /// Set by the user rather than read from the title.
    pub chosen: bool,
    pub line: Option<String>,
}

pub async fn list(
    State(state): State<AppState>,
    jar: SignedCookieJar,
) -> Result<Json<Brands>, ApiError> {
    let user_id = session_user(&jar)?;
    let token = access_token(&state, &user_id).await?;
    let (templates, mut stored) = tokio::try_join!(
        async { Ok::<_, ApiError>(state.hevy.templates(&token).await?) },
        settings::load(&state, &user_id),
    )?;
    let mut brands = build(&templates, &state.catalog, &stored.settings);
    let met: Vec<(String, String)> = brands
        .brands
        .iter()
        .map(|b| (b.id.clone(), b.name.clone()))
        .collect();
    settings::welcome(&state, &user_id, &mut stored, &met).await?;
    let colors = stored.settings.colors();
    for brand in &mut brands.brands {
        brand.color = colors.get(&brand.id).copied();
    }
    Ok(Json(brands))
}

pub fn build(templates: &[ExerciseTemplate], built_in: &Catalog, settings: &Settings) -> Brands {
    let catalog = settings.catalog(built_in);
    let mut by_brand: BTreeMap<String, BrandEntry> = settings
        .brands
        .iter()
        .filter(|b| b.custom || !b.aliases.is_empty())
        .map(|b| (b.id.clone(), entry(&b.id, &b.name, settings)))
        .collect();
    let mut unbranded = Vec::new();
    for (template, brand) in custom_brands(templates, &catalog, settings) {
        let reference = ExerciseRef {
            template_id: template.id.clone(),
            title: template.title.clone(),
            chosen: brand.as_ref().is_some_and(|b| b.chosen)
                || settings.choices.contains_key(&template.id),
            line: brand.as_ref().and_then(|b| b.line.clone()),
        };
        match brand {
            Some(brand) => by_brand
                .entry(brand.brand_id.clone())
                .or_insert_with(|| entry(&brand.brand_id, &brand.brand_name, settings))
                .exercises
                .push(reference),
            None => unbranded.push(reference),
        }
    }

    let mut brands: Vec<BrandEntry> = by_brand.into_values().collect();
    for brand in &mut brands {
        brand.exercises.sort_by(|a, b| a.title.cmp(&b.title));
    }
    brands.sort_by(|a, b| {
        b.exercises
            .len()
            .cmp(&a.exercises.len())
            .then_with(|| a.name.cmp(&b.name))
    });
    unbranded.sort_by(|a, b| a.title.cmp(&b.title));

    let titles: BTreeMap<&str, &str> = templates
        .iter()
        .map(|t| (t.id.as_str(), t.title.as_str()))
        .collect();
    let suggestions = suggest_brands(templates, &catalog, &settings.choices, &settings.ignored)
        .into_iter()
        .map(|s| Suggestion {
            name: s.name,
            exercises: s
                .template_ids
                .into_iter()
                .map(|id| ExerciseRef {
                    title: titles[id.as_str()].to_owned(),
                    template_id: id,
                    chosen: false,
                    line: None,
                })
                .collect(),
        })
        .collect();
    let known = known_brands(&catalog);

    Brands {
        brands,
        known,
        suggestions,
        unbranded,
    }
}

fn entry(id: &str, name: &str, settings: &Settings) -> BrandEntry {
    let setting = settings.brands.iter().find(|b| b.id == id);
    BrandEntry {
        id: id.to_owned(),
        name: setting.map_or(name, |b| b.name.as_str()).to_owned(),
        color: setting.map(|b| b.color),
        custom: setting.is_some_and(|b| b.custom),
        aliases: setting.map(|b| b.aliases.clone()).unwrap_or_default(),
        exercises: Vec::new(),
    }
}

#[derive(Debug, Deserialize)]
pub struct NewBrand {
    pub name: String,
    #[serde(default)]
    pub aliases: Vec<String>,
    /// Exercises to give the new brand, whatever their titles say.
    #[serde(default)]
    pub template_ids: Vec<String>,
}

#[derive(Debug, Serialize)]
pub struct Created {
    pub id: String,
}

pub async fn create(
    State(state): State<AppState>,
    jar: SignedCookieJar,
    Json(new): Json<NewBrand>,
) -> Result<impl IntoResponse, ApiError> {
    let user_id = session_user(&jar)?;
    for id in &new.template_ids {
        check_template_id(id)?;
    }
    let catalog = state.catalog.clone();
    let (_, id) = settings::update(&state, &user_id, |settings| {
        let id = settings.create_brand(&new.name, &new.aliases, &catalog)?;
        for template_id in &new.template_ids {
            let choice = BrandChoice {
                brand_id: Some(id.clone()),
                line: None,
            };
            settings.choose(template_id, Some(choice), &catalog)?;
        }
        check_size(settings)?;
        Ok((true, id))
    })
    .await?;
    Ok((StatusCode::CREATED, Json(Created { id })))
}

#[derive(Debug, Deserialize)]
pub struct Ignored {
    pub name: String,
}

pub async fn ignore_suggestion(
    State(state): State<AppState>,
    jar: SignedCookieJar,
    Json(ignored): Json<Ignored>,
) -> Result<StatusCode, ApiError> {
    let user_id = session_user(&jar)?;
    settings::update(&state, &user_id, |settings| {
        settings.ignore_suggestion(&ignored.name)?;
        Ok((true, ()))
    })
    .await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn change(
    State(state): State<AppState>,
    jar: SignedCookieJar,
    Path(id): Path<String>,
    Json(changes): Json<BrandChanges>,
) -> Result<StatusCode, ApiError> {
    let user_id = session_user(&jar)?;
    let catalog = state.catalog.clone();
    settings::update(&state, &user_id, |settings| {
        settings.change_brand(&id, changes.clone(), &catalog)?;
        Ok((true, ()))
    })
    .await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn remove(
    State(state): State<AppState>,
    jar: SignedCookieJar,
    Path(id): Path<String>,
) -> Result<StatusCode, ApiError> {
    let user_id = session_user(&jar)?;
    settings::update(&state, &user_id, |settings| {
        settings.delete_brand(&id)?;
        Ok((true, ()))
    })
    .await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn choose(
    State(state): State<AppState>,
    jar: SignedCookieJar,
    Path(template_id): Path<String>,
    Json(choice): Json<BrandChoice>,
) -> Result<StatusCode, ApiError> {
    let user_id = session_user(&jar)?;
    check_template_id(&template_id)?;
    let choice = BrandChoice {
        line: choice
            .line
            .map(|line| line.trim().to_owned())
            .filter(|line| !line.is_empty()),
        ..choice
    };
    if choice
        .line
        .as_ref()
        .is_some_and(|line| line.chars().count() > MAX_LINE_CHARS)
    {
        return Err(ApiError::BadRequest("a line of at most 40 characters"));
    }
    let catalog = state.catalog.clone();
    settings::update(&state, &user_id, |settings| {
        settings.choose(&template_id, Some(choice.clone()), &catalog)?;
        check_size(settings)?;
        Ok((true, ()))
    })
    .await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn unchoose(
    State(state): State<AppState>,
    jar: SignedCookieJar,
    Path(template_id): Path<String>,
) -> Result<StatusCode, ApiError> {
    let user_id = session_user(&jar)?;
    let catalog = state.catalog.clone();
    settings::update(&state, &user_id, |settings| {
        let changed = settings.choices.contains_key(&template_id);
        settings.choose(&template_id, None, &catalog)?;
        Ok((changed, ()))
    })
    .await?;
    Ok(StatusCode::NO_CONTENT)
}

#[derive(Debug, Deserialize)]
pub struct Sides {
    pub sides: Vec<Side>,
}

/// `PUT /api/sessions/{workout_id}/{template_id}/sides`: how each set of a session was done.
pub async fn mark_sides(
    State(state): State<AppState>,
    jar: SignedCookieJar,
    Path((workout_id, template_id)): Path<(String, String)>,
    Json(sides): Json<Sides>,
) -> Result<StatusCode, ApiError> {
    let user_id = session_user(&jar)?;
    check_template_id(&workout_id)?;
    check_template_id(&template_id)?;
    settings::update(&state, &user_id, |settings| {
        settings.mark_sides(&workout_id, &template_id, sides.sides.clone())?;
        Ok((true, ()))
    })
    .await?;
    Ok(StatusCode::NO_CONTENT)
}

#[derive(Debug, Deserialize)]
pub struct Setup {
    pub fields: Vec<SetupField>,
}

/// `PUT /api/exercises/{id}/setup`: how a machine is set up.
pub async fn set_setup(
    State(state): State<AppState>,
    jar: SignedCookieJar,
    Path(template_id): Path<String>,
    Json(setup): Json<Setup>,
) -> Result<StatusCode, ApiError> {
    let user_id = session_user(&jar)?;
    check_template_id(&template_id)?;
    settings::update(&state, &user_id, |settings| {
        settings.set_setup(&template_id, setup.fields.clone())?;
        Ok((true, ()))
    })
    .await?;
    Ok(StatusCode::NO_CONTENT)
}

fn check_template_id(id: &str) -> Result<(), ApiError> {
    let valid = !id.is_empty()
        && id.len() <= MAX_ID_CHARS
        && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-');
    if valid {
        Ok(())
    } else {
        Err(ApiError::BadRequest("no such exercise"))
    }
}

fn check_size(settings: &Settings) -> Result<(), ApiError> {
    if settings.choices.len() > MAX_CHOICES {
        return Err(ApiError::BadRequest(
            "too many exercises with a chosen brand",
        ));
    }
    Ok(())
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
    fn lists_brands_suggestions_and_exercises_without_brand() {
        let built_in = Catalog::built_in();
        let templates = [
            template("std", "Leg Press (Machine)", false),
            template("1", "Leg Press (Matrix)", true),
            template("2", "Leg Press (Eleiko)", true),
            template("3", "Hack Squat (Eleiko)", true),
            template("4", "Cable Fly", true),
        ];
        let mut settings = Settings::default();
        let none = BrandChoice {
            brand_id: None,
            line: None,
        };
        settings.choose("1", Some(none), &built_in).unwrap();

        let result = build(&templates, &built_in, &settings);

        assert!(result.brands.is_empty());
        assert_eq!(result.suggestions[0].name, "Eleiko");
        let unbranded: Vec<(&str, bool)> = result
            .unbranded
            .iter()
            .map(|e| (e.template_id.as_str(), e.chosen))
            .collect();
        assert_eq!(
            unbranded,
            [("4", false), ("3", false), ("2", false), ("1", true)]
        );
        assert!(result.known.iter().any(|b| b.id == "matrix"));
    }

    #[test]
    fn a_created_brand_is_listed_even_without_exercises() {
        let built_in = Catalog::built_in();
        let mut settings = Settings::default();
        settings.create_brand("Eleiko", &[], &built_in).unwrap();

        let result = build(&[], &built_in, &settings);

        assert_eq!(result.brands[0].id, "u-eleiko");
        assert!(result.brands[0].custom);
        assert_eq!(result.brands[0].color, Some(0));
    }
}
