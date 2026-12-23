//! What the user set up about brands: the brands they created, the spellings they taught,
//! the colour of each brand, and their choice of brand for given exercises.

use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};
use thiserror::Error;

use crate::catalog::{Catalog, UserBrand};
use crate::history::{Side, sides_key};
use crate::normalize::{fold, folded_words};
use crate::title::BrandChoice;

/// Categorical colour slots of the front, validated for colour vision deficiencies.
pub const COLOR_SLOTS: u8 = 8;
const MAX_NAME_CHARS: usize = 40;
const MAX_ALIASES: usize = 10;
const CUSTOM_PREFIX: &str = "u-";
const MAX_IGNORED: usize = 200;
/// More sessions than anyone marks: a bound on what one user can store.
const MAX_MARKED_SESSIONS: usize = 5000;
const MAX_SETS: usize = 60;
const MAX_SETUPS: usize = 1000;
const MAX_SETUP_FIELDS: usize = 10;
const MAX_SETUP_CHARS: usize = 30;

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct Settings {
    /// Every brand the user has met, in the order they met it.
    #[serde(default)]
    pub brands: Vec<BrandSetting>,
    /// By exercise template id.
    #[serde(default)]
    pub choices: BTreeMap<String, BrandChoice>,
    /// Suggested brands the user said are not brands, folded.
    #[serde(default)]
    pub ignored: Vec<String>,
    /// How each set of a session was done, by `workout id:template id`, in the order logged.
    /// Sessions with every set on both sides are left out.
    #[serde(default)]
    pub sides: BTreeMap<String, Vec<Side>>,
    /// How each machine is set up (seat, back rest...), by template id.
    #[serde(default)]
    pub setups: BTreeMap<String, Vec<SetupField>>,
}

/// One setting of a machine: "Seat" "4".
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct SetupField {
    pub label: String,
    pub value: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct BrandSetting {
    pub id: String,
    pub name: String,
    /// Spellings the user added; the catalog's own are not repeated.
    #[serde(default)]
    pub aliases: Vec<String>,
    /// A slot from 0 to `COLOR_SLOTS - 1`.
    pub color: u8,
    /// Created by the user rather than known to the catalog.
    #[serde(default)]
    pub custom: bool,
}

#[derive(Debug, Error, PartialEq, Eq)]
pub enum SettingsError {
    #[error("a brand needs a name of 1 to 40 characters")]
    InvalidName,
    #[error("at most 10 spellings of 1 to 40 characters")]
    InvalidAliases,
    #[error("no such colour")]
    InvalidColor,
    #[error("this name is already the brand `{0}`")]
    AlreadyKnown(String),
    #[error("no such brand")]
    UnknownBrand,
    #[error("only brands you created can be deleted")]
    NotCustom,
    #[error("too many sets, or too many sessions marked")]
    TooManySides,
    #[error("at most 10 settings of 1 to 30 characters")]
    InvalidSetup,
}

/// What may change on a brand; `None` leaves it as it is.
#[derive(Debug, Clone, Default, Deserialize)]
pub struct BrandChanges {
    pub name: Option<String>,
    pub aliases: Option<Vec<String>>,
    pub color: Option<u8>,
}

impl Settings {
    /// The built-in catalog with the user's brands and spellings.
    pub fn catalog(&self, built_in: &Catalog) -> Catalog {
        let user_brands: Vec<UserBrand> = self
            .brands
            .iter()
            .filter(|b| b.custom || !b.aliases.is_empty())
            .map(|b| UserBrand {
                id: b.id.clone(),
                name: b.name.clone(),
                aliases: b.aliases.clone(),
            })
            .collect();
        built_in.with_user_brands(&user_brands)
    }

    /// Gives a colour to each brand met for the first time, in the order given (most used
    /// first gets the first free colour). Says whether anything was added.
    pub fn welcome<'a>(&mut self, met: impl IntoIterator<Item = (&'a str, &'a str)>) -> bool {
        let mut added = false;
        for (id, name) in met {
            if self.brands.iter().any(|b| b.id == id) {
                continue;
            }
            let color = self.next_color();
            self.brands.push(BrandSetting {
                id: id.to_owned(),
                name: name.to_owned(),
                aliases: Vec::new(),
                color,
                custom: false,
            });
            added = true;
        }
        added
    }

    pub fn colors(&self) -> BTreeMap<String, u8> {
        self.brands
            .iter()
            .map(|b| (b.id.clone(), b.color))
            .collect()
    }

    /// A new brand of the user's, recognised from now on by its name and `aliases`.
    pub fn create_brand(
        &mut self,
        name: &str,
        aliases: &[String],
        built_in: &Catalog,
    ) -> Result<String, SettingsError> {
        let name = valid_name(name)?;
        let aliases = valid_aliases(aliases)?;
        let catalog = self.catalog(built_in);
        let folded = folded_words(&name);
        if let Some(known) = catalog.aliases().iter().find(|a| a.words == folded) {
            return Err(SettingsError::AlreadyKnown(
                catalog.brand(known.brand).id.clone(),
            ));
        }
        let id = format!("{CUSTOM_PREFIX}{}", folded.join("-"));
        if self.brands.iter().any(|b| b.id == id) {
            return Err(SettingsError::AlreadyKnown(id));
        }
        let color = self.next_color();
        self.brands.push(BrandSetting {
            id: id.clone(),
            name,
            aliases,
            color,
            custom: true,
        });
        Ok(id)
    }

    /// Renames a brand, replaces the spellings the user added, or changes its colour. A
    /// known brand met for the first time here is added.
    pub fn change_brand(
        &mut self,
        id: &str,
        changes: BrandChanges,
        built_in: &Catalog,
    ) -> Result<(), SettingsError> {
        if !self.brands.iter().any(|b| b.id == id) {
            let known = built_in
                .brand_by_id(id)
                .ok_or(SettingsError::UnknownBrand)?;
            self.welcome([(known.id.as_str(), known.name.as_str())]);
        }
        let name = changes.name.as_deref().map(valid_name).transpose()?;
        let aliases = changes.aliases.as_deref().map(valid_aliases).transpose()?;
        if changes.color.is_some_and(|c| c >= COLOR_SLOTS) {
            return Err(SettingsError::InvalidColor);
        }
        let brand = self
            .brands
            .iter_mut()
            .find(|b| b.id == id)
            .expect("added above");
        if let Some(name) = name {
            brand.name = name;
        }
        if let Some(aliases) = aliases {
            brand.aliases = aliases;
        }
        if let Some(color) = changes.color {
            brand.color = color;
        }
        Ok(())
    }

    /// Deletes a brand the user created, and their choices of it.
    pub fn delete_brand(&mut self, id: &str) -> Result<(), SettingsError> {
        let brand = self
            .brands
            .iter()
            .position(|b| b.id == id)
            .ok_or(SettingsError::UnknownBrand)?;
        if !self.brands[brand].custom {
            return Err(SettingsError::NotCustom);
        }
        self.brands.remove(brand);
        self.choices
            .retain(|_, choice| choice.brand_id.as_deref() != Some(id));
        Ok(())
    }

    /// Records the user's brand for an exercise, or forgets it (`None`: back to the title).
    pub fn choose(
        &mut self,
        template_id: &str,
        choice: Option<BrandChoice>,
        built_in: &Catalog,
    ) -> Result<(), SettingsError> {
        match choice {
            None => {
                self.choices.remove(template_id);
            }
            Some(choice) => {
                if let Some(id) = &choice.brand_id {
                    let catalog = self.catalog(built_in);
                    let brand = catalog.brand_by_id(id).ok_or(SettingsError::UnknownBrand)?;
                    let (id, name) = (brand.id.clone(), brand.name.clone());
                    self.welcome([(id.as_str(), name.as_str())]);
                }
                self.choices.insert(template_id.to_owned(), choice);
            }
        }
        Ok(())
    }

    /// Stops suggesting `name` as a brand.
    pub fn ignore_suggestion(&mut self, name: &str) -> Result<(), SettingsError> {
        let name = valid_name(name)?;
        let folded = folded_words(&name).join(" ");
        if !self.ignored.contains(&folded) {
            if self.ignored.len() >= MAX_IGNORED {
                self.ignored.remove(0);
            }
            self.ignored.push(folded);
        }
        Ok(())
    }

    /// Marks how each set of one session was done; all on both sides forgets the session.
    pub fn mark_sides(
        &mut self,
        workout_id: &str,
        template_id: &str,
        sides: Vec<Side>,
    ) -> Result<(), SettingsError> {
        if sides.len() > MAX_SETS {
            return Err(SettingsError::TooManySides);
        }
        let key = sides_key(workout_id, template_id);
        if sides.iter().all(|side| *side == Side::Both) {
            self.sides.remove(&key);
            return Ok(());
        }
        if !self.sides.contains_key(&key) && self.sides.len() >= MAX_MARKED_SESSIONS {
            return Err(SettingsError::TooManySides);
        }
        self.sides.insert(key, sides);
        Ok(())
    }

    /// Replaces how a machine is set up; no field forgets it. Empty values are dropped.
    pub fn set_setup(
        &mut self,
        template_id: &str,
        fields: Vec<SetupField>,
    ) -> Result<(), SettingsError> {
        let fields: Vec<SetupField> = fields
            .into_iter()
            .map(|f| SetupField {
                label: f.label.trim().to_owned(),
                value: f.value.trim().to_owned(),
            })
            .filter(|f| !f.value.is_empty())
            .collect();
        let too_long = |text: &str| text.chars().count() > MAX_SETUP_CHARS;
        if fields.len() > MAX_SETUP_FIELDS
            || fields
                .iter()
                .any(|f| f.label.is_empty() || too_long(&f.label) || too_long(&f.value))
        {
            return Err(SettingsError::InvalidSetup);
        }
        if fields.is_empty() {
            self.setups.remove(template_id);
            return Ok(());
        }
        if !self.setups.contains_key(template_id) && self.setups.len() >= MAX_SETUPS {
            return Err(SettingsError::InvalidSetup);
        }
        self.setups.insert(template_id.to_owned(), fields);
        Ok(())
    }

    /// The least used colour, the first one among equals.
    fn next_color(&self) -> u8 {
        (0..COLOR_SLOTS)
            .min_by_key(|slot| self.brands.iter().filter(|b| b.color == *slot).count())
            .expect("there are colour slots")
    }
}

fn valid_name(name: &str) -> Result<String, SettingsError> {
    let name = name.trim();
    let length = name.chars().count();
    if length == 0 || length > MAX_NAME_CHARS || folded_words(name).is_empty() {
        return Err(SettingsError::InvalidName);
    }
    Ok(name.to_owned())
}

fn valid_aliases(aliases: &[String]) -> Result<Vec<String>, SettingsError> {
    if aliases.len() > MAX_ALIASES {
        return Err(SettingsError::InvalidAliases);
    }
    let mut kept: Vec<String> = Vec::new();
    for alias in aliases {
        let alias = valid_name(alias).map_err(|_| SettingsError::InvalidAliases)?;
        if !kept.iter().any(|k| fold(k) == fold(&alias)) {
            kept.push(alias);
        }
    }
    Ok(kept)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn colours_go_to_brands_in_the_order_met_and_stay() {
        let mut settings = Settings::default();
        assert!(settings.welcome([("technogym", "Technogym"), ("matrix", "Matrix")]));
        assert!(!settings.welcome([("matrix", "Matrix")]));
        assert!(settings.welcome([("cybex", "Cybex")]));

        let colors = settings.colors();
        assert_eq!(
            (colors["technogym"], colors["matrix"], colors["cybex"]),
            (0, 1, 2)
        );
    }

    #[test]
    fn a_ninth_brand_takes_the_least_used_colour() {
        let mut settings = Settings::default();
        let ids: Vec<String> = (0..9).map(|i| format!("b{i}")).collect();
        settings.welcome(ids.iter().map(|id| (id.as_str(), id.as_str())));
        assert_eq!(settings.colors()["b8"], 0);
    }

    #[test]
    fn created_brands_are_recognised_in_titles() {
        let built_in = Catalog::built_in();
        let mut settings = Settings::default();
        let id = settings
            .create_brand("Eleiko", &["Eleiko Strength".into()], &built_in)
            .unwrap();

        assert_eq!(id, "u-eleiko");
        let catalog = settings.catalog(&built_in);
        let parsed = crate::parse_title("Squat Rack Eleiko", &catalog);
        assert_eq!(parsed.brand.unwrap().brand_id, "u-eleiko");
    }

    #[test]
    fn a_known_name_is_not_created_twice() {
        let built_in = Catalog::built_in();
        let mut settings = Settings::default();
        assert_eq!(
            settings.create_brand("life fitness", &[], &built_in),
            Err(SettingsError::AlreadyKnown("life-fitness".into()))
        );
        assert_eq!(
            settings.create_brand("  ", &[], &built_in),
            Err(SettingsError::InvalidName)
        );
    }

    #[test]
    fn teaching_a_spelling_to_a_known_brand() {
        let built_in = Catalog::built_in();
        let mut settings = Settings::default();
        settings
            .change_brand(
                "gym80",
                BrandChanges {
                    aliases: Some(vec!["G80".into()]),
                    color: Some(5),
                    ..Default::default()
                },
                &built_in,
            )
            .unwrap();

        let parsed = crate::parse_title("Lat Pulldown (G80)", &settings.catalog(&built_in));
        assert_eq!(parsed.brand.unwrap().brand_id, "gym80");
        assert_eq!(settings.colors()["gym80"], 5);
    }

    #[test]
    fn deleting_a_created_brand_drops_its_choices() {
        let built_in = Catalog::built_in();
        let mut settings = Settings::default();
        let id = settings.create_brand("Eleiko", &[], &built_in).unwrap();
        let choice = BrandChoice {
            brand_id: Some(id.clone()),
            line: None,
        };
        settings.choose("t1", Some(choice), &built_in).unwrap();

        settings.delete_brand(&id).unwrap();

        assert!(settings.choices.is_empty());
        settings.welcome([("matrix", "Matrix")]);
        assert_eq!(
            settings.delete_brand("matrix"),
            Err(SettingsError::NotCustom)
        );
    }

    #[test]
    fn an_ignored_suggestion_is_kept_folded_once() {
        let mut settings = Settings::default();
        settings.ignore_suggestion("Salle Bas").unwrap();
        settings.ignore_suggestion("salle bas").unwrap();
        assert_eq!(settings.ignored, ["salle bas"]);
    }

    #[test]
    fn sides_on_both_sides_are_not_kept() {
        let mut settings = Settings::default();
        settings
            .mark_sides("w1", "t1", vec![Side::Both, Side::Left, Side::Right])
            .unwrap();
        assert_eq!(settings.sides["w1:t1"][1], Side::Left);

        settings.mark_sides("w1", "t1", vec![Side::Both]).unwrap();
        assert!(settings.sides.is_empty());
    }

    #[test]
    fn a_setup_keeps_its_filled_fields() {
        let field = |label: &str, value: &str| SetupField {
            label: label.into(),
            value: value.into(),
        };
        let mut settings = Settings::default();
        settings
            .set_setup("t1", vec![field(" Seat ", "4"), field("Back rest", " ")])
            .unwrap();
        assert_eq!(settings.setups["t1"], [field("Seat", "4")]);

        assert_eq!(
            settings.set_setup("t1", vec![field("", "4")]),
            Err(SettingsError::InvalidSetup)
        );
        settings.set_setup("t1", vec![]).unwrap();
        assert!(settings.setups.is_empty());
    }

    #[test]
    fn a_choice_must_name_a_known_brand() {
        let built_in = Catalog::built_in();
        let mut settings = Settings::default();
        let unknown = BrandChoice {
            brand_id: Some("nope".into()),
            line: None,
        };
        assert_eq!(
            settings.choose("t1", Some(unknown), &built_in),
            Err(SettingsError::UnknownBrand)
        );
        let none = BrandChoice {
            brand_id: None,
            line: None,
        };
        settings.choose("t1", Some(none), &built_in).unwrap();
        settings.choose("t1", None, &built_in).unwrap();
        assert!(settings.choices.is_empty());
    }
}
