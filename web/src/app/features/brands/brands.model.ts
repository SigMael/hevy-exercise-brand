import { BrandPick } from '../../core/brand-pick';
import { BrandChanges, BrandEntry, Brands, ExerciseRef } from '../../core/models';

/** The page as it will be once `pick` is saved for an exercise, shown at once. */
export function withPick(data: Brands, templateId: string, pick: BrandPick): Brands {
  if (pick.kind === 'title') return data;
  const exercise = [...data.brands.flatMap((b) => b.exercises), ...data.unbranded].find(
    (e) => e.template_id === templateId,
  );
  if (!exercise) return data;
  const moved: ExerciseRef = { ...exercise, chosen: true, line: null };
  const without = (list: ExerciseRef[]) => list.filter((e) => e.template_id !== templateId);

  let brands = data.brands.map((b) => ({ ...b, exercises: without(b.exercises) }));
  let unbranded = without(data.unbranded);
  if (pick.kind === 'none') {
    unbranded = [...unbranded, moved].sort((a, b) => a.title.localeCompare(b.title));
  } else {
    const id = pick.kind === 'brand' ? pick.id : '';
    if (!brands.some((b) => b.id === id)) {
      const name =
        pick.kind === 'new' ? pick.name : (data.known.find((b) => b.id === id)?.name ?? id);
      brands = [...brands, newEntry(id, name, pick.kind === 'new')];
    }
    brands = brands.map((b) => (b.id === id ? { ...b, exercises: [...b.exercises, moved] } : b));
  }
  return { ...data, brands, unbranded };
}

/** The page with a brand's colour or spellings changed, shown at once. */
export function withBrandChanges(data: Brands, id: string, changes: BrandChanges): Brands {
  return {
    ...data,
    brands: data.brands.map((b) => (b.id === id ? { ...b, ...changes } : b)),
  };
}

/** Exercises per brand, by brand id. */
export function usage(data: Brands): Record<string, number> {
  return Object.fromEntries(data.brands.map((b) => [b.id, b.exercises.length]));
}

function newEntry(id: string, name: string, custom: boolean): BrandEntry {
  return { id, name, color: null, custom, aliases: [], exercises: [] };
}
