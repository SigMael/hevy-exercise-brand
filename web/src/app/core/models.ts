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
}
