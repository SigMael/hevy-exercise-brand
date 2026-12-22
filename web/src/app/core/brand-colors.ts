import { BrandMatch } from './models';

/** Categorical slots in styles.css, validated light and dark. */
export const COLOR_SLOTS = 8;

/** What a machine with no brand, or the built-in Hevy exercise, is drawn in. */
export const NO_BRAND_COLOR = 'var(--text-secondary)';

export function slotColor(slot: number | null | undefined): string {
  return slot === null || slot === undefined || slot < 0 || slot >= COLOR_SLOTS
    ? NO_BRAND_COLOR
    : `var(--series-${slot + 1})`;
}

/** The colour of a brand: the user's, kept wherever the brand shows. */
export function brandColor(
  brand: Pick<BrandMatch, 'brand_id'> | null | undefined,
  colors: Record<string, number>,
): string {
  return brand ? slotColor(colors[brand.brand_id]) : NO_BRAND_COLOR;
}

export interface MachineStyle {
  color: string;
  /** A second machine of the same colour (same brand, or none) is drawn dashed. */
  dashed: boolean;
}

/** Colour of each machine, by template id: its brand's, the second of a colour dashed. */
export function machineStyles(
  machines: { template_id: string; brand: BrandMatch | null }[],
  colors: Record<string, number>,
): Map<string, MachineStyle> {
  const seen = new Set<string>();
  const styles = new Map<string, MachineStyle>();
  for (const machine of machines) {
    const color = brandColor(machine.brand, colors);
    styles.set(machine.template_id, { color, dashed: seen.has(color) });
    seen.add(color);
  }
  return styles;
}
