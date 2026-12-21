//! Finds the exercises a Hevy user duplicated once per machine brand, so they can be tagged
//! with the brand instead.
//!
//! Hevy's public API cannot edit or delete an exercise template, and templates have no brand
//! field. The brand therefore has to be read from the titles people already wrote
//! ([`parse_title`]), and the duplicates grouped by movement ([`group_by_brand`]).

pub mod catalog;
pub mod grouping;
pub mod hevy;
mod normalize;
pub mod title;

pub use catalog::{Brand, Catalog, CatalogError};
pub use grouping::{BrandGroup, StandardExercise, Variant, group_by_brand};
pub use hevy::{ExerciseTemplate, ExerciseTemplatePage};
pub use title::{BrandMatch, ParsedTitle, parse_title};
