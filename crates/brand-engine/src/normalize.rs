//! Text folding shared by brand matching and grouping: case, accents and punctuation ignored.

/// A word of a title: as written, and folded for comparison.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Word {
    pub original: String,
    pub folded: String,
}

/// Splits text into words on anything that is not a letter or a digit
/// (spaces, dashes, slashes, `™`...). "Gym80" stays one word, "gym 80" makes two.
pub fn words(text: &str) -> Vec<Word> {
    text.split(|c: char| !c.is_alphanumeric())
        .filter(|word| !word.is_empty())
        .map(|word| Word {
            original: word.to_string(),
            folded: fold(word),
        })
        .collect()
}

/// Lower case without accents: "Élévation" -> "elevation", "Œuvre" -> "oeuvre".
pub fn fold(text: &str) -> String {
    let mut folded = String::with_capacity(text.len());
    for c in text.chars().flat_map(char::to_lowercase) {
        match c {
            'à' | 'á' | 'â' | 'ã' | 'ä' | 'å' => folded.push('a'),
            'ç' => folded.push('c'),
            'è' | 'é' | 'ê' | 'ë' => folded.push('e'),
            'ì' | 'í' | 'î' | 'ï' => folded.push('i'),
            'ñ' => folded.push('n'),
            'ò' | 'ó' | 'ô' | 'õ' | 'ö' => folded.push('o'),
            'ù' | 'ú' | 'û' | 'ü' => folded.push('u'),
            'ý' | 'ÿ' => folded.push('y'),
            'œ' => folded.push_str("oe"),
            'æ' => folded.push_str("ae"),
            'ß' => folded.push_str("ss"),
            other => folded.push(other),
        }
    }
    folded
}

/// Folded words of a phrase: the form brand aliases are compared in.
pub fn folded_words(text: &str) -> Vec<String> {
    words(text).into_iter().map(|word| word.folded).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn folds_case_and_accents() {
        assert_eq!(fold("Élévation Latérale"), "elevation laterale");
        assert_eq!(fold("Œuf"), "oeuf");
    }

    #[test]
    fn splits_on_punctuation_and_symbols() {
        assert_eq!(
            folded_words("Back Extension LifeFitness™ - v2"),
            ["back", "extension", "lifefitness", "v2"]
        );
    }
}
