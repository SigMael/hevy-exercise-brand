//! Finds the exercises a Hevy user duplicated once per machine brand, so they can be tagged
//! with the brand instead.
//!
//! Hevy's public API cannot edit or delete an exercise template, and templates have no brand
//! field. The brand therefore has to be read from the titles people already wrote
//! ([`parse_title`]), the duplicates grouped by movement ([`group_by_brand`]), and their
//! history read machine by machine ([`movement_history`]).

pub mod catalog;
pub mod grouping;
pub mod hevy;
pub mod history;
mod normalize;
pub mod settings;
pub mod suggest;
pub mod title;

pub use catalog::{Brand, Catalog, CatalogError, UserBrand};
pub use grouping::{BrandGroup, StandardExercise, Variant, group_by_brand};
pub use hevy::{ExerciseTemplate, ExerciseTemplatePage};
pub use history::{
    HistorySet, LastTime, MachineSummary, MovementHistory, Session, Side, TopSet, movement_history,
    sides_key,
};
pub use settings::{BrandChanges, BrandSetting, COLOR_SLOTS, Settings, SettingsError, SetupField};
pub use suggest::{BrandSuggestion, suggest_brands};
pub use title::{BrandChoice, BrandMatch, ParsedTitle, parse_title, parse_title_with};
