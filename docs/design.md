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
Exercises and histories are read when a page is opened and never stored; only the OAuth tokens
are kept, and deleted with "Disconnect and delete my data".

## Privacy

No exercise title or workout from a real account is committed: tests use made-up titles.
