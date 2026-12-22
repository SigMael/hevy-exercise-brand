//! Groups a page shaped like `GET /v1/exercise_templates` (synthetic titles, no user data).

use brand_engine::{Catalog, ExerciseTemplatePage, group_by_brand};

const PAGE: &str = r#"{
  "page": 1,
  "page_count": 1,
  "exercise_templates": [
    { "id": "7EB3F7C3", "title": "Chest Press (Machine)", "type": "weight_reps",
      "primary_muscle_group": "chest", "secondary_muscle_groups": ["shoulders", "triceps"],
      "equipment": "machine", "is_custom": false },
    { "id": "c-1", "title": "Chest Press (Nautilus)", "is_custom": true },
    { "id": "c-2", "title": "chest press LifeFitness™", "is_custom": true },
    { "id": "c-3", "title": "Lat Pulldown (gym80 - Pure Kraft)", "is_custom": true },
    { "id": "c-4", "title": "Lat Pulldown (Gym 80 - Sygnum)", "is_custom": true },
    { "id": "c-5", "title": "Hammer Curl (Dumbbell)", "is_custom": true },
    { "id": "c-6", "title": "Hammer Curl (Cable)", "is_custom": true }
  ]
}"#;

#[test]
fn groups_a_hevy_page() {
    let page: ExerciseTemplatePage = serde_json::from_str(PAGE).unwrap();
    let groups = group_by_brand(
        &page.exercise_templates,
        &Catalog::built_in(),
        &Default::default(),
    );

    let summary: Vec<(&str, usize, Option<&str>)> = groups
        .iter()
        .map(|g| {
            let standard = g.standard.as_ref().map(|s| s.template_id.as_str());
            (g.base.as_str(), g.variants.len(), standard)
        })
        .collect();
    assert_eq!(
        summary,
        [
            ("Chest Press", 2, Some("7EB3F7C3")),
            ("Lat Pulldown", 2, None)
        ]
    );

    let lines: Vec<Option<&str>> = groups[1]
        .variants
        .iter()
        .map(|v| v.brand.as_ref().and_then(|b| b.line.as_deref()))
        .collect();
    assert_eq!(lines, [Some("Sygnum"), Some("Pure Kraft")]);
}
