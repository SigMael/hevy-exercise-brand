import { slotColor } from './brand-colors';
import { KnownBrand } from './models';

/** What the user picks for an exercise's brand. */
export type BrandPick =
  | { kind: 'title' }
  | { kind: 'none' }
  | { kind: 'brand'; id: string }
  | { kind: 'new'; name: string };

/** A brand offered by the picker. */
export interface BrandOption {
  id: string;
  name: string;
  color: string;
  /** The user's exercises with this brand. */
  used: number;
}

/** Brands the user already uses first, most used first; then the others by name. */
export function brandOptions(
  known: KnownBrand[],
  colors: Record<string, number>,
  used: Record<string, number>,
): BrandOption[] {
  return known
    .map((brand) => ({
      id: brand.id,
      name: brand.name,
      color: slotColor(colors[brand.id]),
      used: used[brand.id] ?? 0,
    }))
    .sort((a, b) => b.used - a.used || a.name.localeCompare(b.name));
}

/** Lower case, without accents: what a search compares. */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

/** The pick that puts an exercise back as it was: its brand, none, or its title. */
export function undoPick(chosen: boolean, brandId: string | null): BrandPick {
  if (!chosen) return { kind: 'title' };
  return brandId === null ? { kind: 'none' } : { kind: 'brand', id: brandId };
}
