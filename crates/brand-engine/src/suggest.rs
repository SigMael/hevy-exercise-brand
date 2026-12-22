//! Brands the catalog does not know, found in the user's titles: a word in brackets or at the
//! end of several custom exercises, that no built-in Hevy exercise uses.

use std::collections::{BTreeMap, HashSet};

use serde::Serialize;

use crate::catalog::Catalog;
use crate::hevy::ExerciseTemplate;
use crate::normalize::folded_words;
use crate::title::{BrandChoice, brand_candidates, parse_title_with};

/// Exercises sharing a candidate before it is worth suggesting.
const MIN_EXERCISES: usize = 2;

/// Exercise words that built-in titles, all in English, do not teach.
const OTHER_EXERCISE_WORDS: &[&str] = &[
    "machine",
    "poulie",
    "haltere",
    "halteres",
    "barre",
    "assis",
    "assise",
    "debout",
    "incline",
    "inclinee",
    "decline",
    "declinee",
    "unilateral",
    "unilaterale",
    "bilateral",
    "bilaterale",
    "prise",
    "serree",
    "large",
    "neutre",
    "pronation",
    "supination",
    "gauche",
    "droite",
    "horizontal",
    "horizontale",
    "vertical",
    "verticale",
    "convergent",
    "convergente",
    "guidee",
    "libre",
    "lourd",
    "leger",
    "old",
    "new",
    "ancienne",
    "nouvelle",
    "quadri",
    "ischio",
    "fessiers",
    "pecs",
    "dos",
    "epaules",
    "bras",
    "jambes",
    "mollets",
    "abdos",
];

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct BrandSuggestion {
    /// As the user wrote it most often.
    pub name: String,
    pub template_ids: Vec<String>,
}

/// Most widespread first. Exercises with a brand, or whose brand the user chose, are left out,
/// and so are the `ignored` candidates (folded).
pub fn suggest_brands(
    templates: &[ExerciseTemplate],
    catalog: &Catalog,
    choices: &BTreeMap<String, BrandChoice>,
    ignored: &[String],
) -> Vec<BrandSuggestion> {
    let vocabulary: HashSet<String> = templates
        .iter()
        .filter(|t| !t.is_custom)
        .flat_map(|t| folded_words(&t.title))
        .chain(OTHER_EXERCISE_WORDS.iter().map(|w| (*w).to_owned()))
        .collect();
    let known = |word: &str| vocabulary.contains(word);

    // By folded candidate: the exercises, and how often each spelling was used.
    let mut found: BTreeMap<String, (Vec<String>, BTreeMap<String, usize>)> = BTreeMap::new();
    for template in templates.iter().filter(|t| t.is_custom) {
        if choices.contains_key(&template.id)
            || parse_title_with(&template.title, catalog, None)
                .brand
                .is_some()
        {
            continue;
        }
        let mut seen = HashSet::new();
        for (folded, original) in brand_candidates(&template.title, &known) {
            if !seen.insert(folded.clone()) {
                continue;
            }
            let entry = found.entry(folded).or_default();
            entry.0.push(template.id.clone());
            *entry.1.entry(original).or_default() += 1;
        }
    }

    let mut suggestions: Vec<BrandSuggestion> = found
        .into_iter()
        .filter(|(folded, _)| !ignored.contains(folded))
        .map(|(_, found)| found)
        .filter(|(ids, _)| ids.len() >= MIN_EXERCISES)
        .map(|(template_ids, spellings)| {
            let name = spellings
                .into_iter()
                .max_by(|a, b| a.1.cmp(&b.1).then_with(|| b.0.cmp(&a.0)))
                .map(|(spelling, _)| spelling)
                .expect("a candidate has a spelling");
            BrandSuggestion { name, template_ids }
        })
        .collect();
    suggestions.sort_by(|a, b| {
        b.template_ids
            .len()
            .cmp(&a.template_ids.len())
            .then_with(|| a.name.cmp(&b.name))
    });
    suggestions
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
    fn suggests_a_word_repeated_where_brands_are_written() {
        let templates = [
            template("b1", "Leg Press (Machine)", false),
            template("b2", "Seated Row (Cable)", false),
            template("1", "Leg Press (Eleiko)", true),
            template("2", "Seated Row eleiko", true),
            template("3", "Chest Fly (Gymleco)", true),
            template("4", "Leg Press (Machine)", true),
            template("5", "Seated Row (Cable)", true),
            template("6", "Pec Deck (Matrix)", true),
        ];

        let suggestions = suggest_brands(&templates, &Catalog::built_in(), &BTreeMap::new(), &[]);

        assert_eq!(
            suggestions,
            [BrandSuggestion {
                name: "Eleiko".into(),
                template_ids: vec!["1".into(), "2".into()]
            }]
        );
    }

    #[test]
    fn leaves_out_exercises_whose_brand_was_chosen() {
        let templates = [
            template("1", "Leg Press (Eleiko)", true),
            template("2", "Seated Row (Eleiko)", true),
        ];
        let choices = BTreeMap::from([(
            "2".to_owned(),
            BrandChoice {
                brand_id: None,
                line: None,
            },
        )]);

        assert!(suggest_brands(&templates, &Catalog::built_in(), &choices, &[]).is_empty());
    }

    #[test]
    fn an_ignored_word_is_not_suggested_again() {
        let templates = [
            template("1", "Leg Press (Eleiko)", true),
            template("2", "Seated Row (Eleiko)", true),
        ];
        let ignored = ["eleiko".to_owned()];

        assert!(
            suggest_brands(&templates, &Catalog::built_in(), &BTreeMap::new(), &ignored).is_empty()
        );
    }

    #[test]
    fn french_exercise_words_are_not_brands() {
        let templates = [
            template("1", "Leg Press (Unilatérale)", true),
            template("2", "Hack Squat (unilaterale)", true),
        ];

        assert!(suggest_brands(&templates, &Catalog::built_in(), &BTreeMap::new(), &[]).is_empty());
    }
}
