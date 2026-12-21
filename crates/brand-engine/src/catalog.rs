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
