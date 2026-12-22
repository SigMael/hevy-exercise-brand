import { Brands } from '../../core/models';
import { withBrandChanges, withPick } from './brands.model';

const ref = (template_id: string, title: string) => ({
  template_id,
  title,
  chosen: false,
  line: null,
});

const DATA: Brands = {
  brands: [
    {
      id: 'matrix',
      name: 'Matrix',
      color: 1,
      custom: false,
      aliases: [],
      exercises: [ref('a', 'Leg Curl (Matrix)')],
    },
  ],
  known: [
    { id: 'cybex', name: 'Cybex' },
    { id: 'matrix', name: 'Matrix' },
  ],
  suggestions: [],
  unbranded: [ref('b', 'Cable Fly'), ref('c', 'Leg Press')],
};

describe('brands page, before the server answers', () => {
  it('moves an exercise to the brand picked', () => {
    const next = withPick(DATA, 'c', { kind: 'brand', id: 'cybex' });

    expect(next.unbranded.map((e) => e.template_id)).toEqual(['b']);
    const cybex = next.brands.find((b) => b.id === 'cybex')!;
    expect(cybex.exercises).toEqual([{ ...ref('c', 'Leg Press'), chosen: true }]);
  });

  it('moves an exercise out of its brand', () => {
    const next = withPick(DATA, 'a', { kind: 'none' });

    expect(next.brands[0].exercises).toEqual([]);
    expect(next.unbranded.map((e) => e.template_id)).toEqual(['b', 'a', 'c']);
  });

  it('shows a new colour at once', () => {
    expect(withBrandChanges(DATA, 'matrix', { color: 6 }).brands[0].color).toBe(6);
  });
});
