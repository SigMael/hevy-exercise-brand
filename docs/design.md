# Design notes

## Problem

Hevy has no notion of machine brand. Users who train in several gyms, or on several machines for
the same movement, duplicate the exercise per brand. Their progression is split, and custom
copies often lose the muscle groups and equipment of the built-in exercise they copy.

## Hevy API constraints (checked 2026-12-21)

| Need | API | Consequence |
| --- | --- | --- |
| List exercises | `GET /v1/exercise_templates` (paged, 100 max) | Full read of built-in and custom exercises. |
| Rename or tag an exercise | No `PUT`/`PATCH`, no brand field; `equipment` is a generic enum | The brand cannot be stored on the template: it is read from the titles. |
| History per exercise | `GET /v1/exercise_history/{templateId}`, one entry per set | One movement's history = the histories of its copies, kept machine by machine. |

Sources: the Hevy developer portal and the community OpenAPI description used by
`chrisdoc/hevy-mcp`. 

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

## Read-only, by choice

The app writes nothing to Hevy: no notes, no merge, no new exercise. It presents, on the user's
real data, what an exercise page could be in Hevy with the machine as a choice on the exercise.
Exercises and histories are read when a page is opened and never stored. Kept per user: the
OAuth tokens and the settings (brands created, spellings added, colour of each brand, the
brand chosen for some exercises, machine setups by template id, and the side of each marked
set by workout and template id: never a title nor a set's content). Both are deleted with
"Disconnect and delete my data".

## User brands and colours

- A brand gets the least used of the 8 categorical colours the first time it is met (most used
  brands first) and keeps it; the user can change it. Colour follows the brand, never its rank.
- The user's choice for an exercise wins over its title: another brand, or none. When it names
  another brand than the title, the whole title becomes the base movement.
- Suggested brands: a word inside brackets, or the last word of a title, shared by at least two
  custom exercises with no brand, that is not a word of Hevy's built-in exercise titles nor a
  common French exercise word.

## Privacy

No exercise title or workout from a real account is committed: tests use made-up titles.

## One-side sets

Hevy has no field for a set done on one side, so the user marks them: both sides (default,
never assumed otherwise), one side at a time, left or right. The exercise page then shows
either view as if only those sets had been logged: loads on one side are not comparable to
loads on both.
