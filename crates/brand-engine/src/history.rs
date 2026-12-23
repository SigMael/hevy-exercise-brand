//! One movement's history across the machines it was done on: each copy of the exercise is
//! one machine, read from `GET /v1/exercise_history/{templateId}` (one entry per set).
//!
//! Loads are not comparable from one brand to another, so nothing is added up across
//! machines: each session keeps its machine, and each machine its own last and best sets.

use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

/// A set as `GET /v1/exercise_history/{templateId}` returns it.
#[derive(Debug, Clone, Deserialize)]
pub struct HistorySet {
    pub workout_id: String,
    /// ISO 8601: sorts in time order as text.
    pub workout_start_time: String,
    pub exercise_template_id: String,
    #[serde(default)]
    pub weight_kg: Option<f64>,
    #[serde(default)]
    pub reps: Option<u32>,
    /// `warmup`, `normal`, `failure` or `dropset`.
    pub set_type: String,
}

impl HistorySet {
    fn is_working(&self) -> bool {
        self.set_type != "warmup"
    }
}

/// A heaviest set: weight, then reps to break a tie.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub struct TopSet {
    pub weight_kg: Option<f64>,
    pub reps: Option<u32>,
}

impl SetLine {
    fn of(set: &HistorySet) -> Self {
        Self {
            set_type: set.set_type.clone(),
            weight_kg: set.weight_kg,
            reps: set.reps,
            side: Side::Both,
        }
    }
}

/// How a set was done, as the user marked it: Hevy does not record it.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Side {
    /// Both sides together: the default.
    #[default]
    Both,
    /// One side at a time, the same on each.
    Each,
    Left,
    Right,
}

impl TopSet {
    fn of(set: &HistorySet) -> Self {
        Self {
            weight_kg: set.weight_kg,
            reps: set.reps,
        }
    }

    fn is_heavier_than(&self, other: &Self) -> bool {
        let weight = |s: &Self| s.weight_kg.unwrap_or(0.0);
        let reps = |s: &Self| s.reps.unwrap_or(0);
        weight(self) > weight(other) || (weight(self) == weight(other) && reps(self) > reps(other))
    }
}

/// A set as it was logged.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct SetLine {
    pub set_type: String,
    pub weight_kg: Option<f64>,
    pub reps: Option<u32>,
    pub side: Side,
}

impl Session {
    /// Where the user's marks of this session's sets are kept.
    pub fn sides_key(&self) -> String {
        sides_key(&self.workout_id, &self.template_id)
    }

    /// Marks each set with the side the user said, in the order logged.
    pub fn mark_sides(&mut self, sides: &[Side]) {
        for (set, side) in self.sets.iter_mut().zip(sides) {
            set.side = *side;
        }
    }
}

pub fn sides_key(workout_id: &str, template_id: &str) -> String {
    format!("{workout_id}:{template_id}")
}

/// The movement done once on one machine.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Session {
    pub workout_id: String,
    pub start_time: String,
    pub template_id: String,
    pub working_sets: usize,
    pub top_set: TopSet,
    /// Every set in the order logged, warm-ups included.
    pub sets: Vec<SetLine>,
}

/// One machine's record: its sessions are in [`MovementHistory::sessions`].
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct MachineSummary {
    pub template_id: String,
    pub sessions: usize,
    /// The top set of the latest session.
    pub last: Option<LastTime>,
    /// The heaviest set ever done on this machine.
    pub best: Option<TopSet>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct LastTime {
    pub start_time: String,
    pub top_set: TopSet,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct MovementHistory {
    /// In the order the templates were given.
    pub machines: Vec<MachineSummary>,
    /// Oldest first, all machines together.
    pub sessions: Vec<Session>,
}

/// The sessions of each template (warm-up sets left out), and what each machine says.
/// A session with only warm-up sets does not count.
pub fn movement_history(templates: &[(String, Vec<HistorySet>)]) -> MovementHistory {
    let mut sessions = Vec::new();
    let mut machines = Vec::new();

    for (template_id, sets) in templates {
        let mut by_workout: BTreeMap<(&str, &str), Vec<&HistorySet>> = BTreeMap::new();
        for set in sets {
            by_workout
                .entry((&set.workout_start_time, &set.workout_id))
                .or_default()
                .push(set);
        }
        let own: Vec<Session> = by_workout
            .into_iter()
            .filter_map(|((start_time, workout_id), sets)| {
                let working: Vec<&HistorySet> = sets
                    .iter()
                    .copied()
                    .filter(|set| set.is_working())
                    .collect();
                (!working.is_empty()).then(|| Session {
                    workout_id: workout_id.to_owned(),
                    start_time: start_time.to_owned(),
                    template_id: template_id.clone(),
                    working_sets: working.len(),
                    top_set: heaviest(&working),
                    sets: sets.iter().map(|set| SetLine::of(set)).collect(),
                })
            })
            .collect();

        let best = own
            .iter()
            .map(|session| session.top_set)
            .reduce(|best, top| {
                if top.is_heavier_than(&best) {
                    top
                } else {
                    best
                }
            });
        machines.push(MachineSummary {
            template_id: template_id.clone(),
            sessions: own.len(),
            last: own.last().map(|session| LastTime {
                start_time: session.start_time.clone(),
                top_set: session.top_set,
            }),
            best,
        });
        sessions.extend(own);
    }

    sessions.sort_by(|a, b| a.start_time.cmp(&b.start_time));
    MovementHistory { machines, sessions }
}

fn heaviest(sets: &[&HistorySet]) -> TopSet {
    sets.iter()
        .map(|set| TopSet::of(set))
        .reduce(|best, top| {
            if top.is_heavier_than(&best) {
                top
            } else {
                best
            }
        })
        .expect("a session has at least one working set")
}

#[cfg(test)]
mod tests {
    use super::*;

    fn set(workout: &str, day: u32, template: &str, kg: f64, reps: u32, kind: &str) -> HistorySet {
        HistorySet {
            workout_id: workout.into(),
            workout_start_time: format!("2026-11-{day:02}T18:00:00Z"),
            exercise_template_id: template.into(),
            weight_kg: Some(kg),
            reps: Some(reps),
            set_type: kind.into(),
        }
    }

    #[test]
    fn keeps_each_machine_apart_and_orders_sessions_in_time() {
        let history = movement_history(&[
            (
                "techno".into(),
                vec![
                    set("w1", 3, "techno", 20.0, 12, "warmup"),
                    set("w1", 3, "techno", 50.0, 10, "normal"),
                    set("w1", 3, "techno", 55.0, 8, "normal"),
                    set("w3", 17, "techno", 55.0, 10, "normal"),
                ],
            ),
            (
                "matrix".into(),
                vec![set("w2", 10, "matrix", 80.0, 10, "normal")],
            ),
        ]);

        let order: Vec<&str> = history
            .sessions
            .iter()
            .map(|s| s.workout_id.as_str())
            .collect();
        assert_eq!(order, ["w1", "w2", "w3"]);
        assert_eq!(history.sessions[0].working_sets, 2);
        let kinds: Vec<&str> = history.sessions[0]
            .sets
            .iter()
            .map(|s| s.set_type.as_str())
            .collect();
        assert_eq!(kinds, ["warmup", "normal", "normal"]);
        assert_eq!(
            history.sessions[0].top_set,
            TopSet {
                weight_kg: Some(55.0),
                reps: Some(8)
            }
        );

        let techno = &history.machines[0];
        assert_eq!(techno.sessions, 2);
        let last = techno.last.as_ref().unwrap();
        assert!(last.start_time.starts_with("2026-11-17"));
        assert_eq!(last.top_set.reps, Some(10));
        assert_eq!(
            techno.best,
            Some(TopSet {
                weight_kg: Some(55.0),
                reps: Some(10)
            })
        );
        assert_eq!(history.machines[1].best.unwrap().weight_kg, Some(80.0));
    }

    #[test]
    fn a_machine_never_used_has_no_last_time() {
        let history = movement_history(&[(
            "unused".into(),
            vec![set("w1", 3, "unused", 20.0, 12, "warmup")],
        )]);

        assert_eq!(history.machines[0].sessions, 0);
        assert_eq!(history.machines[0].last, None);
        assert!(history.sessions.is_empty());
    }

    #[test]
    fn bodyweight_sets_compare_by_reps() {
        let mut first = set("w1", 3, "dip", 0.0, 8, "normal");
        first.weight_kg = None;
        let mut second = first.clone();
        second.reps = Some(12);

        let history = movement_history(&[("dip".into(), vec![first, second])]);

        assert_eq!(history.sessions[0].top_set.reps, Some(12));
    }
}
