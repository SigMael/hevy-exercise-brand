import { BrandPick } from '../../core/brand-pick';
import { BrandMatch, Duplicates, KnownBrand } from '../../core/models';

/**
 * The page as it will be once `pick` is saved, shown at once. A movement that gains or loses a
 * copy is regrouped by the server, on the reading that follows the save.
 */
export function withPick(data: Duplicates, templateId: string, pick: BrandPick): Duplicates {
  if (pick.kind === 'title') return data;
  const brand = pickedBrand(pick, data.known);
  return {
    ...data,
    groups: data.groups.map((group) => ({
      ...group,
      variants: group.variants.map((variant) =>
        variant.template_id === templateId ? { ...variant, brand, chosen: true } : variant,
      ),
    })),
  };
}

function pickedBrand(pick: BrandPick, known: KnownBrand[]): BrandMatch | null {
  switch (pick.kind) {
    case 'brand': {
      const name = known.find((b) => b.id === pick.id)?.name ?? pick.id;
      return { brand_id: pick.id, brand_name: name, line: null, chosen: true };
    }
    case 'new':
      return { brand_id: '', brand_name: pick.name, line: null, chosen: true };
    default:
      return null;
  }
}

/** Exercises per brand, by brand id. */
export function usage(data: Duplicates): Record<string, number> {
  return Object.fromEntries(data.brands.map((b) => [b.id, b.exercises]));
}
