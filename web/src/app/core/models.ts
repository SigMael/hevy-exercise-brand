/** `GET /api/duplicates`, as the brand-api serializes it. */
export interface Duplicates {
  custom_exercises: number;
  branded_exercises: number;
  /** Most used first. */
  brands: BrandCount[];
  /** Largest groups first. */
  groups: BrandGroup[];
  /** Colour slot (0 to 7) of each brand, by brand id. */
  colors: Record<string, number>;
  /** Every brand an exercise can be given, by name. */
  known: KnownBrand[];
}

export interface KnownBrand {
  id: string;
  name: string;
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
  /** The user chose its brand, or chose none. */
  chosen: boolean;
}

export interface BrandMatch {
  brand_id: string;
  brand_name: string;
  /** Product line or generation: "Pure Kraft", "Old"... */
  line: string | null;
  /** Set by the user rather than read from the title. */
  chosen: boolean;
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
  /** Colour slot of each brand, by brand id. */
  colors: Record<string, number>;
  /** How each machine is set up, by template id: only those filled in. */
  setups: Record<string, SetupField[]>;
}

/** One setting of a machine: "Seat" "4". */
export interface SetupField {
  label: string;
  value: string;
}

/** How a set was done, as the user marked it: both sides (default), each side, left, right. */
export type Side = 'both' | 'each' | 'left' | 'right';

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
  side: Side;
}

/** `GET /api/brands`. */
export interface Brands {
  /** Brands with exercises, or set up by the user; most exercises first. */
  brands: BrandEntry[];
  known: KnownBrand[];
  /** Words that look like brands in several titles; most exercises first. */
  suggestions: Suggestion[];
  /** Custom exercises with no brand, by title. */
  unbranded: ExerciseRef[];
}

export interface BrandEntry {
  id: string;
  name: string;
  color: number | null;
  /** Created by the user. */
  custom: boolean;
  /** Spellings the user added. */
  aliases: string[];
  exercises: ExerciseRef[];
}

export interface Suggestion {
  name: string;
  exercises: ExerciseRef[];
}

export interface ExerciseRef {
  template_id: string;
  title: string;
  /** Set by the user rather than read from the title. */
  chosen: boolean;
  line: string | null;
}

/** `PATCH /api/brands/{id}`: what is left out stays as it is. */
export interface BrandChanges {
  name?: string;
  aliases?: string[];
  color?: number;
}
