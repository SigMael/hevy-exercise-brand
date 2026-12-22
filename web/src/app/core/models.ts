/** `GET /api/duplicates`, as the brand-api serializes it. */
export interface Duplicates {
  custom_exercises: number;
  branded_exercises: number;
  /** Most used first. */
  brands: BrandCount[];
  /** Largest groups first. */
  groups: BrandGroup[];
}

export interface BrandCount {
  id: string;
  name: string;
  exercises: number;
}

/** One movement done on several brands' machines. */
export interface BrandGroup {
  key: string;
  base: string;
  variants: Variant[];
  /** The built-in Hevy exercise these could be merged into. */
  standard: StandardExercise | null;
}

export interface Variant {
  template_id: string;
  title: string;
  /** Null for a custom copy with no brand in its title. */
  brand: BrandMatch | null;
}

export interface BrandMatch {
  brand_id: string;
  brand_name: string;
  /** Product line or generation: "Pure Kraft", "Old"... */
  line: string | null;
}

export interface StandardExercise {
  template_id: string;
  title: string;
  thumbnail_url: string | null;
}

/** `GET /api/groups/{key}/history`. */
export interface GroupHistory {
  key: string;
  base: string;
  /** Picture of the built-in Hevy exercise, if there is one. */
  thumbnail_url: string | null;
  /** The copies, then the built-in Hevy exercise if there is one. */
  machines: Machine[];
  /** Oldest first, all machines together. */
  sessions: Session[];
}

export interface Machine {
  template_id: string;
  title: string;
  brand: BrandMatch | null;
  built_in: boolean;
  sessions: number;
  last: LastTime | null;
  best: TopSet | null;
}

export interface LastTime {
  start_time: string;
  top_set: TopSet;
}

/** The heaviest set of a session. Weight is null for bodyweight exercises. */
export interface TopSet {
  weight_kg: number | null;
  reps: number | null;
}

export interface Session {
  workout_id: string;
  start_time: string;
  template_id: string;
  working_sets: number;
  top_set: TopSet;
  /** Every set in the order logged, warm-ups included. */
  sets: SetLine[];
}

export interface SetLine {
  /** `warmup`, `normal`, `failure` or `dropset`. */
  set_type: string;
  weight_kg: number | null;
  reps: number | null;
}
