# Design notes

## Problem

Hevy has no notion of machine brand. Users who train in several gyms, or on several machines for
the same movement, duplicate the exercise per brand. Their progression is split, and custom
copies often lose the muscle groups and equipment of the built-in exercise they copy.

## Hevy API constraints (checked 2026-12-21)

| Need | API | Consequence |
| --- | --- | --- |
| List exercises | `GET /v1/exercise_templates` (paged, 100 max) | Full read of built-in and custom exercises. |
| Rename or tag an exercise | No `PUT`/`PATCH`, no brand field; `equipment` is a generic enum | The brand cannot be stored on the template: it lives in this app and in notes. |
| Delete a duplicate | No `DELETE` | The user deletes leftover duplicates in Hevy themselves; the app lists them. |
| History per exercise | `GET /v1/exercise_history/{templateId}` | Unified history = union of the group's templates. |
| Tag a workout | `PUT /v1/workouts/{id}`: full replacement, `exercises[].notes` and `exercise_template_id` | Brand note per exercise, and the merge, are possible. A full replacement means every field must be sent back unchanged: fetch, patch, put, verify. |
| Tag a routine | `PUT /v1/routines/{id}`, `exercises[].notes` | "Brand B, last time 120 kg" shown while logging. |
| New workouts | Webhook on workout creation | Suggest the brand right after a session. |

Sources: the Hevy developer portal and the community OpenAPI description used by
`chrisdoc/hevy-mcp`. To be re-checked against the official reference before any write is coded.

## Brand detection

`brand-engine` reads titles with a catalog of brands and aliases (`data/brands.toml`):

- whole-word, case- and accent-insensitive matching ("LifeFitness™", "life fitness", "GYM 80");
- the longest alias wins ("Hammer Strength" over "Hammer");
- "weak" aliases that are also everyday words ("hammer", "prime") only count inside brackets or
  at the end of the title, and never next to "curl" or "grip";
- what is written with the brand in brackets is the product line ("Pure Kraft"), and generation
  words before it ("Old Technogym") too;
- the rest of the title is the base movement; the grouping key is the folded base without
  generic equipment words, so "Chest Press (Machine)" and "Chest Press (Nautilus)" meet.

## Writes and user control

Every write to Hevy is previewed, confirmed by the user, done one workout at a time, and
reversible from a backup taken before the first write. The app never deletes anything in Hevy.

## Privacy

No exercise title or workout from a real account is committed: tests use made-up titles.
