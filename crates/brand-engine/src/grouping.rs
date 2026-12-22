//! Groups a user's custom exercises that are the same movement on different brands' machines,
//! and finds the built-in Hevy exercise each group could be merged into.

use std::collections::BTreeMap;

use serde::Serialize;

use crate::catalog::Catalog;
use crate::hevy::ExerciseTemplate;
use crate::title::{BrandChoice, BrandMatch, parse_title, parse_title_with};

/// One movement done on several machines: "Leg Curl" on Technogym, Matrix and Cybex.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct BrandGroup {
    pub key: String,
    /// Display name: the base of the first variant, alphabetically.
    pub base: String,
    pub variants: Vec<Variant>,
    /// The built-in Hevy exercise with the same base, if there is one.
    pub standard: Option<StandardExercise>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Variant {
    pub template_id: String,
    pub title: String,
    /// `None` for a custom exercise with the same base and no brand in its title.
    pub brand: Option<BrandMatch>,
    /// The user chose its brand, or chose none.
    pub chosen: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct StandardExercise {
    pub template_id: String,
    pub title: String,
    pub thumbnail_url: Option<String>,
}

impl BrandGroup {
    pub fn branded_variants(&self) -> usize {
        self.variants.iter().filter(|v| v.brand.is_some()).count()
    }

    /// Worth showing: one brand duplicate of a built-in exercise, or two custom variants.
    fn is_duplicate(&self) -> bool {
        self.branded_variants() >= 1 && (self.variants.len() >= 2 || self.standard.is_some())
    }
}

/// Custom exercises grouped by base movement, keeping only groups with a brand duplicate.
/// The user's `choices` of brand, by template id, win over the titles. Largest groups first.
pub fn group_by_brand(
    templates: &[ExerciseTemplate],
    catalog: &Catalog,
    choices: &BTreeMap<String, BrandChoice>,
) -> Vec<BrandGroup> {
    let mut groups: BTreeMap<String, BrandGroup> = BTreeMap::new();
    let mut standards: BTreeMap<String, StandardExercise> = BTreeMap::new();

    for template in templates {
        let parsed = if template.is_custom {
            parse_title_with(&template.title, catalog, choices.get(&template.id))
        } else {
            parse_title(&template.title, catalog)
        };
        if parsed.key.is_empty() {
            continue;
        }
        if !template.is_custom {
            if parsed.brand.is_none() {
                standards
                    .entry(parsed.key)
                    .or_insert_with(|| StandardExercise {
                        template_id: template.id.clone(),
                        title: template.title.clone(),
                        thumbnail_url: template.thumbnail_url.clone(),
                    });
            }
            continue;
        }
        let group = groups
            .entry(parsed.key.clone())
            .or_insert_with(|| BrandGroup {
                key: parsed.key,
                base: parsed.base.clone(),
                variants: Vec::new(),
                standard: None,
            });
        if parsed.base < group.base {
            group.base = parsed.base;
        }
        group.variants.push(Variant {
            template_id: template.id.clone(),
            title: template.title.clone(),
            brand: parsed.brand,
            chosen: choices.contains_key(&template.id),
        });
    }

    let mut groups: Vec<BrandGroup> = groups
        .into_values()
        .map(|mut group| {
            group.standard = standards.get(&group.key).cloned();
            group.variants.sort_by(|a, b| a.title.cmp(&b.title));
            group
        })
        .filter(BrandGroup::is_duplicate)
        .collect();
    groups.sort_by(|a, b| {
        b.variants
            .len()
            .cmp(&a.variants.len())
            .then_with(|| a.key.cmp(&b.key))
    });
    groups
}

#[cfg(test)]
mod tests {
    use super::*;

    fn template(id: &str, title: &str, is_custom: bool) -> ExerciseTemplate {
        ExerciseTemplate {
            id: id.to_string(),
            title: title.to_string(),
            is_custom,
            thumbnail_url: None,
        }
    }

    fn groups(templates: &[ExerciseTemplate]) -> Vec<BrandGroup> {
        group_by_brand(templates, &Catalog::built_in(), &BTreeMap::new())
    }

    #[test]
    fn a_chosen_brand_joins_the_group_of_its_movement() {
        let choices = BTreeMap::from([(
            "2".to_owned(),
            BrandChoice {
                brand_id: Some("cybex".into()),
                line: None,
            },
        )]);
        let result = group_by_brand(
            &[
                template("1", "Leg Curl (Technogym)", true),
                template("2", "Leg Curl", true),
            ],
            &Catalog::built_in(),
            &choices,
        );

        let brands: Vec<Option<&str>> = result[0]
            .variants
            .iter()
            .map(|v| v.brand.as_ref().map(|b| b.brand_id.as_str()))
            .collect();
        assert_eq!(brands, [Some("cybex"), Some("technogym")]);
        assert!(result[0].variants[0].brand.as_ref().unwrap().chosen);
    }

    #[test]
    fn groups_brand_variants_of_one_movement() {
        let result = groups(&[
            template("1", "Leg Curl (Technogym)", true),
            template("2", "leg curl Matrix", true),
            template("3", "Leg Curl", true),
            template("4", "Squat (Barbell)", false),
        ]);
        assert_eq!(result.len(), 1);
        let group = &result[0];
        assert_eq!(group.base, "Leg Curl");
        assert_eq!(group.variants.len(), 3);
        assert_eq!(group.branded_variants(), 2);
        assert_eq!(group.standard, None);
    }

    #[test]
    fn finds_the_built_in_exercise_to_merge_into() {
        let result = groups(&[
            template("std", "Chest Press (Machine)", false),
            template("1", "Chest Press (Nautilus)", true),
        ]);
        assert_eq!(result.len(), 1);
        assert_eq!(
            result[0].standard,
            Some(StandardExercise {
                template_id: "std".into(),
                title: "Chest Press (Machine)".into(),
                thumbnail_url: None,
            })
        );
    }

    #[test]
    fn single_branded_exercise_without_twin_is_not_a_duplicate() {
        assert!(groups(&[template("1", "Belt Squat (Panatta)", true)]).is_empty());
    }

    #[test]
    fn custom_exercises_without_brand_are_not_duplicates() {
        let result = groups(&[
            template("1", "Cable Fly", true),
            template("2", "cable fly", true),
        ]);
        assert!(result.is_empty());
    }

    #[test]
    fn largest_groups_first() {
        let result = groups(&[
            template("1", "Row (Cybex)", true),
            template("2", "Row (Matrix)", true),
            template("3", "Pec Deck (Cybex)", true),
            template("4", "Pec Deck (Matrix)", true),
            template("5", "Pec Deck (Precor)", true),
        ]);
        let keys: Vec<&str> = result.iter().map(|g| g.key.as_str()).collect();
        assert_eq!(keys, ["pec deck", "row"]);
    }
}
