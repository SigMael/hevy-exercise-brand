//! The brand catalog (`data/brands.toml`) and the aliases it is matched by.

use serde::Deserialize;

use crate::normalize::folded_words;

const BUILT_IN: &str = include_str!("../../../data/brands.toml");

#[derive(Debug, thiserror::Error)]
pub enum CatalogError {
    #[error("invalid brand catalog: {0}")]
    Parse(#[from] toml::de::Error),
    #[error("brand `{0}` is declared twice")]
    DuplicateId(String),
    #[error("brand `{0}` has no alias")]
    NoAlias(String),
}

/// A brand as the user set it up: one they created, or a known one they taught spellings to.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct UserBrand {
    pub id: String,
    pub name: String,
    pub aliases: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Brand {
    pub id: String,
    pub name: String,
}

/// One way of writing a brand, as folded words: "life fitness" -> ["life", "fitness"].
#[derive(Debug, Clone)]
pub struct Alias {
    pub brand: usize,
    pub words: Vec<String>,
    /// An everyday word too ("hammer"): only trusted where a brand is usually written.
    pub weak: bool,
}

#[derive(Debug, Clone)]
pub struct Catalog {
    brands: Vec<Brand>,
    /// Longest first, so "hammer strength" wins over "hammer".
    aliases: Vec<Alias>,
}

#[derive(Deserialize)]
struct CatalogFile {
    brand: Vec<BrandEntry>,
}

#[derive(Deserialize)]
struct BrandEntry {
    id: String,
    name: String,
    aliases: Vec<String>,
    #[serde(default)]
    weak_aliases: Vec<String>,
}

impl Catalog {
    /// The catalog shipped with the engine.
    pub fn built_in() -> Self {
        Self::from_toml(BUILT_IN).expect("data/brands.toml is checked by the tests")
    }

    pub fn from_toml(text: &str) -> Result<Self, CatalogError> {
        let file: CatalogFile = toml::from_str(text)?;
        let mut brands = Vec::with_capacity(file.brand.len());
        let mut aliases = Vec::new();

        for entry in file.brand {
            if brands.iter().any(|brand: &Brand| brand.id == entry.id) {
                return Err(CatalogError::DuplicateId(entry.id));
            }
            if entry.aliases.is_empty() {
                return Err(CatalogError::NoAlias(entry.id));
            }
            let index = brands.len();
            let strong = entry.aliases.iter().map(|alias| (alias, false));
            let weak = entry.weak_aliases.iter().map(|alias| (alias, true));
            aliases.extend(strong.chain(weak).map(|(alias, weak)| Alias {
                brand: index,
                words: folded_words(alias),
                weak,
            }));
            brands.push(Brand {
                id: entry.id,
                name: entry.name,
            });
        }

        aliases.retain(|alias| !alias.words.is_empty());
        aliases.sort_by_key(|alias| std::cmp::Reverse(alias.words.len()));
        Ok(Self { brands, aliases })
    }

    /// This catalog with the user's own brands added, and the spellings they taught to the
    /// brands it already knows.
    pub fn with_user_brands<'a>(&self, brands: impl IntoIterator<Item = &'a UserBrand>) -> Self {
        let mut catalog = self.clone();
        for user_brand in brands {
            let index = match catalog.brands.iter().position(|b| b.id == user_brand.id) {
                Some(index) => index,
                None => {
                    catalog.brands.push(Brand {
                        id: user_brand.id.clone(),
                        name: user_brand.name.clone(),
                    });
                    catalog.brands.len() - 1
                }
            };
            let spellings = std::iter::once(&user_brand.name).chain(&user_brand.aliases);
            catalog.aliases.extend(spellings.map(|alias| Alias {
                brand: index,
                words: folded_words(alias),
                weak: false,
            }));
        }
        catalog.aliases.retain(|alias| !alias.words.is_empty());
        catalog
            .aliases
            .sort_by_key(|alias| std::cmp::Reverse(alias.words.len()));
        catalog
    }

    pub fn brand_by_id(&self, id: &str) -> Option<&Brand> {
        self.brands.iter().find(|brand| brand.id == id)
    }

    pub fn brand(&self, index: usize) -> &Brand {
        &self.brands[index]
    }

    pub fn brands(&self) -> &[Brand] {
        &self.brands
    }

    pub fn aliases(&self) -> &[Alias] {
        &self.aliases
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn built_in_catalog_loads() {
        let catalog = Catalog::built_in();
        assert!(catalog.brands().len() >= 15);
        assert!(catalog.brands().iter().any(|brand| brand.id == "technogym"));
    }

    #[test]
    fn longest_aliases_come_first() {
        let catalog = Catalog::built_in();
        let lengths: Vec<usize> = catalog.aliases().iter().map(|a| a.words.len()).collect();
        assert!(lengths.windows(2).all(|pair| pair[0] >= pair[1]));
    }

    #[test]
    fn user_brands_and_spellings_are_matched_like_built_in_ones() {
        let catalog = Catalog::built_in().with_user_brands(&[
            UserBrand {
                id: "u-eleiko".into(),
                name: "Eleiko".into(),
                aliases: vec![],
            },
            UserBrand {
                id: "technogym".into(),
                name: "Technogym".into(),
                aliases: vec!["TG".into()],
            },
        ]);

        assert_eq!(catalog.brand_by_id("u-eleiko").unwrap().name, "Eleiko");
        assert_eq!(
            catalog.brands().len(),
            Catalog::built_in().brands().len() + 1
        );
        let tg = catalog
            .aliases()
            .iter()
            .find(|a| a.words == ["tg"])
            .unwrap();
        assert_eq!(catalog.brand(tg.brand).id, "technogym");
    }

    #[test]
    fn rejects_duplicate_ids() {
        let text = r#"
            [[brand]]
            id = "a"
            name = "A"
            aliases = ["a"]
            [[brand]]
            id = "a"
            name = "A again"
            aliases = ["aa"]
        "#;
        assert!(matches!(
            Catalog::from_toml(text),
            Err(CatalogError::DuplicateId(id)) if id == "a"
        ));
    }

    #[test]
    fn rejects_brand_without_alias() {
        let text = r#"
            [[brand]]
            id = "a"
            name = "A"
            aliases = []
        "#;
        assert!(matches!(
            Catalog::from_toml(text),
            Err(CatalogError::NoAlias(_))
        ));
    }
}
