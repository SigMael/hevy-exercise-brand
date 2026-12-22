import { brandColor, machineStyles, slotColor } from './brand-colors';
import { BrandMatch } from './models';

const brand = (brand_id: string): BrandMatch => ({
  brand_id,
  brand_name: brand_id,
  line: null,
  chosen: false,
});

describe('brand colours', () => {
  it('follow the brand, not its rank', () => {
    const colors = { matrix: 3, technogym: 0 };
    expect(brandColor(brand('matrix'), colors)).toBe('var(--series-4)');
    expect(brandColor(null, colors)).toBe('var(--text-secondary)');
    expect(slotColor(8)).toBe('var(--text-secondary)');
  });

  it('dash the second machine of a colour', () => {
    const styles = machineStyles(
      [
        { template_id: 'a', brand: brand('matrix') },
        { template_id: 'b', brand: brand('matrix') },
        { template_id: 'c', brand: brand('technogym') },
        { template_id: 'd', brand: null },
      ],
      { matrix: 1, technogym: 0 },
    );
    expect([...styles.values()]).toEqual([
      { color: 'var(--series-2)', dashed: false },
      { color: 'var(--series-2)', dashed: true },
      { color: 'var(--series-1)', dashed: false },
      { color: 'var(--text-secondary)', dashed: false },
    ]);
  });
});
