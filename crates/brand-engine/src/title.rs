//! Reads an exercise title as "base exercise + machine brand (+ product line)".
//!
//! People write the brand in many ways: "Leg Curl (Technogym)", "Seated Row Matrix",
//! "Pec Deck LifeFitness™", "Shoulder Press (Machine gym80 - Pure Kraft)". The parser finds
//! the brand wherever it is, keeps what was next to it in the brackets as the product line,
//! and leaves the base exercise, from which the grouping key is made.

use serde::{Deserialize, Serialize};

use crate::catalog::{Alias, Catalog};
use crate::normalize::{Word, words};

/// Words that only say "it is a machine": dropped from product lines and grouping keys.
const EQUIPMENT_WORDS: &[&str] = &["machine", "machines", "appareil"];

/// Words that give a weak alias its everyday meaning ("hammer curl", "curl hammer").
const EVERYDAY_NEIGHBOURS: &[&str] = &["curl", "curls", "grip", "grips"];

/// Words before a brand that name a generation of machines ("Old Technogym").
const GENERATION_WORDS: &[&str] = &[
    "old", "new", "ancien", "ancienne", "nouveau", "nouvelle", "vieille",
];

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ParsedTitle {
    /// The title without the brand, for display: "Leg Curl".
    pub base: String,
    /// Folded base without equipment words: titles with the same key are the same exercise.
    pub key: String,
    pub brand: Option<BrandMatch>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct BrandMatch {
    pub brand_id: String,
    pub brand_name: String,
    /// What was written with the brand: "Pure Kraft", "Old"...
    pub line: Option<String>,
    /// Set by the user rather than read from the title.
    pub chosen: bool,
}

/// The user's say on one exercise's brand, over what the title suggests.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct BrandChoice {
    /// `None`: the exercise has no brand, whatever its title says.
    pub brand_id: Option<String>,
    #[serde(default)]
    pub line: Option<String>,
}

/// A run of the title, either plain text or the inside of brackets.
#[derive(Debug)]
struct Segment {
    words: Vec<Word>,
    in_brackets: bool,
}

/// Where an alias was found in the title.
#[derive(Debug)]
struct Hit<'a> {
    segment: usize,
    start: usize,
    alias: &'a Alias,
}

pub fn parse_title(title: &str, catalog: &Catalog) -> ParsedTitle {
    let segments = segments(title);
    let Some(hit) = best_hit(&segments, catalog) else {
        return unbranded(&segments);
    };

    let segment = &segments[hit.segment];
    let end = hit.start + hit.alias.words.len();
    let (line, kept_words) = if segment.in_brackets {
        let rest = segment.words[..hit.start]
            .iter()
            .chain(&segment.words[end..]);
        let line_words: Vec<&Word> = rest.filter(|word| !is_equipment(word)).collect();
        (join(line_words), None)
    } else {
        let generation_start = generation_start(&segment.words[..hit.start]);
        let line = join(segment.words[generation_start..hit.start].iter());
        let kept = segment.words[..generation_start]
            .iter()
            .chain(&segment.words[end..])
            .cloned()
            .collect::<Vec<_>>();
        (line, Some(kept))
    };

    let base_segments = segments.iter().enumerate().filter_map(|(index, s)| {
        if index != hit.segment {
            return Some((s.words.clone(), s.in_brackets));
        }
        kept_words.clone().map(|kept| (kept, false))
    });
    let (base, key) = base_and_key(base_segments);
    let brand = catalog.brand(hit.alias.brand);

    ParsedTitle {
        base,
        key,
        brand: Some(BrandMatch {
            brand_id: brand.id.clone(),
            brand_name: brand.name.clone(),
            line: (!line.is_empty()).then_some(line),
            chosen: false,
        }),
    }
}

/// The title read with the user's choice when there is one: the brand they chose, and the
/// whole title as the base unless it is the brand the title names.
pub fn parse_title_with(
    title: &str,
    catalog: &Catalog,
    choice: Option<&BrandChoice>,
) -> ParsedTitle {
    let detected = parse_title(title, catalog);
    let Some(choice) = choice else {
        return detected;
    };
    let chosen = choice
        .brand_id
        .as_deref()
        .and_then(|id| catalog.brand_by_id(id));
    let same_brand = detected
        .brand
        .as_ref()
        .zip(chosen)
        .is_some_and(|(found, brand)| found.brand_id == brand.id);
    let mut parsed = if same_brand {
        detected
    } else {
        unbranded(&segments(title))
    };
    parsed.brand = chosen.map(|brand| BrandMatch {
        brand_id: brand.id.clone(),
        brand_name: brand.name.clone(),
        line: choice
            .line
            .clone()
            .or_else(|| parsed.brand.as_ref().and_then(|b| b.line.clone())),
        chosen: true,
    });
    parsed
}

/// Words that might name a brand the catalog does not know: the inside of brackets, or the
/// last word, once the words of `vocabulary` (exercise words) are set aside.
pub(crate) fn brand_candidates(
    title: &str,
    vocabulary: &dyn Fn(&str) -> bool,
) -> Vec<(String, String)> {
    let segments = segments(title);
    let last = segments.len().saturating_sub(1);
    let mut candidates = Vec::new();
    for (index, segment) in segments.iter().enumerate() {
        let unknown: Vec<&Word> = segment
            .words
            .iter()
            .filter(|word| !vocabulary(&word.folded) && is_name_like(word))
            .collect();
        if segment.in_brackets {
            if (1..=2).contains(&unknown.len()) {
                candidates.push(phrase(&unknown));
            }
        } else if index == last && segment.words.len() >= 2 {
            let end = segment.words.last().expect("a segment has words");
            if !vocabulary(&end.folded) && is_name_like(end) {
                candidates.push(phrase(&[end]));
            }
        }
    }
    candidates
}

/// Folded and as written.
fn phrase(words: &[&Word]) -> (String, String) {
    let folded = words
        .iter()
        .map(|w| w.folded.as_str())
        .collect::<Vec<_>>()
        .join(" ");
    let original = words
        .iter()
        .map(|w| w.original.as_str())
        .collect::<Vec<_>>()
        .join(" ");
    (folded, original)
}

/// Brand names have letters and some length: not "2", "x", "v2".
fn is_name_like(word: &Word) -> bool {
    word.folded.chars().count() >= 3
        && word.folded.chars().any(char::is_alphabetic)
        && !word.folded.chars().all(|c| c.is_ascii_digit())
}

fn unbranded(segments: &[Segment]) -> ParsedTitle {
    let (base, key) = base_and_key(segments.iter().map(|s| (s.words.clone(), s.in_brackets)));
    ParsedTitle {
        base,
        key,
        brand: None,
    }
}

/// Splits "Shoulder Press (Machine gym80) v2" into "Shoulder Press", "Machine gym80", "v2".
/// An unclosed bracket runs to the end of the title.
fn segments(title: &str) -> Vec<Segment> {
    let mut segments = Vec::new();
    let mut current = String::new();
    let mut in_brackets = false;

    for c in title.chars() {
        let opens = matches!(c, '(' | '[');
        let closes = matches!(c, ')' | ']');
        if (opens && !in_brackets) || (closes && in_brackets) {
            push_segment(&mut segments, &current, in_brackets);
            current.clear();
            in_brackets = opens;
        } else if !opens && !closes {
            current.push(c);
        }
    }
    push_segment(&mut segments, &current, in_brackets);
    segments
}

fn push_segment(segments: &mut Vec<Segment>, text: &str, in_brackets: bool) {
    let words = words(text);
    if !words.is_empty() {
        segments.push(Segment { words, in_brackets });
    }
}

/// The most trustworthy brand mention: a full alias over a weak one, in brackets over plain
/// text, longer over shorter, then the first one.
fn best_hit<'a>(segments: &[Segment], catalog: &'a Catalog) -> Option<Hit<'a>> {
    let last_segment = segments.len().checked_sub(1)?;
    segments
        .iter()
        .enumerate()
        .flat_map(|(index, segment)| {
            catalog.aliases().iter().flat_map(move |alias| {
                (0..segment.words.len())
                    .filter(move |&start| matches_at(&segment.words, start, alias))
                    .map(move |start| Hit {
                        segment: index,
                        start,
                        alias,
                    })
            })
        })
        .filter(|hit| !hit.alias.weak || weak_hit_is_brand(hit, segments, last_segment))
        .min_by_key(|hit| {
            (
                hit.alias.weak,
                !segments[hit.segment].in_brackets,
                std::cmp::Reverse(hit.alias.words.len()),
                hit.segment,
                hit.start,
            )
        })
}

fn matches_at(words: &[Word], start: usize, alias: &Alias) -> bool {
    words
        .get(start..start + alias.words.len())
        .is_some_and(|window| window.iter().zip(&alias.words).all(|(w, a)| &w.folded == a))
}

/// "hammer" is the brand in "Leg Press (Hammer)" or "Iso Row Hammer", the grip in
/// "Hammer Curl (Dumbbell)" or "Curl Hammer".
fn weak_hit_is_brand(hit: &Hit, segments: &[Segment], last_segment: usize) -> bool {
    let segment = &segments[hit.segment];
    let end = hit.start + hit.alias.words.len();
    let where_brands_go =
        segment.in_brackets || (hit.segment == last_segment && end == segment.words.len());
    let before = hit.start.checked_sub(1).map(|i| &segment.words[i]);
    let after = segment.words.get(end);
    let everyday_use = before
        .into_iter()
        .chain(after)
        .any(|word| EVERYDAY_NEIGHBOURS.contains(&word.folded.as_str()));
    where_brands_go && !everyday_use
}

/// Index where the generation words right before the brand start ("Pulldown Old Technogym").
fn generation_start(before_brand: &[Word]) -> usize {
    let generation_words = before_brand
        .iter()
        .rev()
        .take_while(|word| GENERATION_WORDS.contains(&word.folded.as_str()))
        .count();
    before_brand.len() - generation_words
}

fn base_and_key(segments: impl Iterator<Item = (Vec<Word>, bool)>) -> (String, String) {
    let mut base_parts = Vec::new();
    let mut key_parts = Vec::new();
    for (words, in_brackets) in segments.filter(|(words, _)| !words.is_empty()) {
        let text = join(words.iter());
        base_parts.push(if in_brackets {
            format!("({text})")
        } else {
            text
        });
        key_parts.extend(
            words
                .iter()
                .filter(|word| !is_equipment(word))
                .map(|word| word.folded.clone()),
        );
    }
    (base_parts.join(" "), key_parts.join(" "))
}

fn is_equipment(word: &Word) -> bool {
    EQUIPMENT_WORDS.contains(&word.folded.as_str())
}

fn join<'a>(words: impl IntoIterator<Item = &'a Word>) -> String {
    words
        .into_iter()
        .map(|word| word.original.as_str())
        .collect::<Vec<_>>()
        .join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_choice_overrides_the_title() {
        let catalog = Catalog::built_in();
        let none = BrandChoice {
            brand_id: None,
            line: None,
        };
        let parsed = parse_title_with("Leg Extension (Hammer)", &catalog, Some(&none));
        assert_eq!(parsed.brand, None);
        assert_eq!(parsed.base, "Leg Extension (Hammer)");

        let matrix = BrandChoice {
            brand_id: Some("matrix".into()),
            line: Some("Ultra".into()),
        };
        let parsed = parse_title_with("Leg Press Horizontal", &catalog, Some(&matrix));
        let brand = parsed.brand.unwrap();
        assert_eq!((brand.brand_name.as_str(), brand.chosen), ("Matrix", true));
        assert_eq!(brand.line.as_deref(), Some("Ultra"));
        assert_eq!(parsed.key, "leg press horizontal");
    }

    #[test]
    fn confirming_the_brand_of_the_title_keeps_its_base() {
        let choice = BrandChoice {
            brand_id: Some("technogym".into()),
            line: None,
        };
        let parsed = parse_title_with(
            "Leg Curl (Old Technogym)",
            &Catalog::built_in(),
            Some(&choice),
        );
        assert_eq!(parsed.base, "Leg Curl");
        assert_eq!(parsed.brand.unwrap().line.as_deref(), Some("Old"));
    }

    fn parse(title: &str) -> ParsedTitle {
        parse_title(title, &Catalog::built_in())
    }

    fn brand(title: &str) -> Option<String> {
        parse(title).brand.map(|brand| brand.brand_id)
    }

    #[test]
    fn brand_in_brackets() {
        let parsed = parse("Leg Curl (Technogym)");
        assert_eq!(parsed.base, "Leg Curl");
        assert_eq!(parsed.key, "leg curl");
        assert_eq!(parsed.brand.unwrap().brand_name, "Technogym");
    }

    #[test]
    fn brand_as_suffix() {
        let parsed = parse("Seated Row Matrix");
        assert_eq!(parsed.base, "Seated Row");
        assert_eq!(parsed.brand.unwrap().brand_id, "matrix");
    }

    #[test]
    fn brand_glued_or_with_symbols() {
        assert_eq!(
            brand("Pec Deck LifeFitness™").as_deref(),
            Some("life-fitness")
        );
        assert_eq!(
            brand("Pec Deck (life fitness)").as_deref(),
            Some("life-fitness")
        );
        assert_eq!(brand("Lat Pulldown (GYM 80)").as_deref(), Some("gym80"));
        assert_eq!(brand("Lat Pulldown gym80").as_deref(), Some("gym80"));
    }

    #[test]
    fn product_line_next_to_brand_in_brackets() {
        let parsed = parse("Shoulder Press (Machine gym80 - Pure Kraft)");
        assert_eq!(parsed.base, "Shoulder Press");
        assert_eq!(parsed.key, "shoulder press");
        let brand = parsed.brand.unwrap();
        assert_eq!(brand.brand_id, "gym80");
        assert_eq!(brand.line.as_deref(), Some("Pure Kraft"));
    }

    #[test]
    fn generation_before_brand() {
        let parsed = parse("Chest Fly (Old Technogym)");
        assert_eq!(parsed.brand.unwrap().line.as_deref(), Some("Old"));
        let parsed = parse("Chest Fly Old Technogym");
        assert_eq!(parsed.base, "Chest Fly");
        assert_eq!(parsed.brand.unwrap().line.as_deref(), Some("Old"));
    }

    #[test]
    fn other_brackets_stay_in_the_base() {
        let parsed = parse("Leg Press (Single Leg) Cybex");
        assert_eq!(parsed.base, "Leg Press (Single Leg)");
        assert_eq!(parsed.key, "leg press single leg");
    }

    #[test]
    fn accents_and_case_do_not_split_groups() {
        assert_eq!(
            parse("Élévations latérales (Nautilus)").key,
            parse("elevations Laterales Precor").key
        );
    }

    #[test]
    fn longest_alias_wins() {
        let parsed = parse("Hammer Strength Iso Row");
        assert_eq!(parsed.base, "Iso Row");
        assert_eq!(parsed.brand.unwrap().brand_id, "hammer-strength");
    }

    #[test]
    fn hammer_as_brand() {
        assert_eq!(
            brand("Leg Extension (Hammer)").as_deref(),
            Some("hammer-strength")
        );
        assert_eq!(brand("Iso Row Hammer").as_deref(), Some("hammer-strength"));
    }

    #[test]
    fn hammer_as_grip() {
        assert_eq!(brand("Hammer Curl (Dumbbell)"), None);
        assert_eq!(brand("Curl Hammer"), None);
        assert_eq!(brand("Preacher Curl (Hammer Grip)"), None);
        assert_eq!(brand("Hammer Row (Cable)"), None);
    }

    #[test]
    fn real_brand_wins_over_grip() {
        let parsed = parse("Hammer Curl (Nautilus)");
        assert_eq!(parsed.base, "Hammer Curl");
        assert_eq!(parsed.brand.unwrap().brand_id, "nautilus");
    }

    #[test]
    fn standard_machine_title_has_no_brand() {
        let parsed = parse("Chest Press (Machine)");
        assert_eq!(parsed.brand, None);
        assert_eq!(parsed.base, "Chest Press (Machine)");
        assert_eq!(parsed.key, "chest press");
    }

    #[test]
    fn unclosed_bracket() {
        let parsed = parse("Calf Raise (Panatta");
        assert_eq!(parsed.base, "Calf Raise");
        assert_eq!(parsed.brand.unwrap().brand_id, "panatta");
    }

    #[test]
    fn empty_title() {
        let parsed = parse("  ");
        assert_eq!(parsed.base, "");
        assert_eq!(parsed.brand, None);
    }
}
