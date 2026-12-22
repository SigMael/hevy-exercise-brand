import { Machine, Session } from '../../core/models';
import { MachineStyle } from '../../core/brand-colors';
import { Box, dateTicks, loadChart, nearestPoint, niceTicks } from './load-chart.model';

const STYLES = new Map<string, MachineStyle>([
  ['a', { color: 'var(--series-1)', dashed: false }],
  ['c', { color: 'var(--series-1)', dashed: true }],
]);

const BOX: Box = { width: 600, height: 240, top: 10, right: 100, bottom: 30, left: 40 };

function machine(id: string): Machine {
  return {
    template_id: id,
    title: id,
    brand: null,
    built_in: false,
    sessions: 0,
    last: null,
    best: null,
  };
}

function session(id: string, day: number, kg: number | null): Session {
  return {
    workout_id: `${id}-${day}`,
    start_time: `2026-11-${String(day).padStart(2, '0')}T18:00:00Z`,
    template_id: id,
    working_sets: 3,
    top_set: { weight_kg: kg, reps: 10 },
    sets: [],
  };
}

describe('load chart', () => {
  it('rounds the weight axis up to a nice step', () => {
    expect(niceTicks(0, 87)).toEqual([0, 20, 40, 60, 80, 100]);
    expect(niceTicks(0, 40)).toEqual([0, 10, 20, 30, 40]);
  });

  it('shows the first and last days, and more over a long period', () => {
    expect(dateTicks(0, 86_400_000)).toHaveLength(2);
    expect(dateTicks(0, 90 * 86_400_000)).toHaveLength(4);
  });

  it('keeps colours with the machines and leaves out those never used', () => {
    const chart = loadChart(
      [machine('a'), machine('unused'), machine('c')],
      [session('a', 1, 50), session('c', 8, 80), session('a', 15, 55)],
      BOX,
      STYLES,
    )!;

    expect(chart.lines.map((l) => [l.machine.template_id, l.color, l.dashed])).toEqual([
      ['a', 'var(--series-1)', false],
      ['c', 'var(--series-1)', true],
    ]);
    expect(chart.lines[0].points).toHaveLength(2);
    expect(chart.lines[0].points[0].x).toBe(BOX.left);
    expect(chart.lines[0].points[1].x).toBe(BOX.width - BOX.right);
  });

  it('keeps end labels apart when lines end close together', () => {
    const chart = loadChart(
      [machine('a'), machine('b')],
      [session('a', 1, 60), session('b', 2, 61)],
      BOX,
      STYLES,
    )!;

    const [first, second] = chart.lines.map((l) => l.labelY).sort((p, q) => p - q);
    expect(second - first).toBeGreaterThanOrEqual(14);
  });

  it('finds the session under the finger, on the machine chosen', () => {
    const chart = loadChart(
      [machine('a'), machine('c')],
      [session('a', 1, 50), session('c', 8, 80), session('a', 15, 55)],
      BOX,
      STYLES,
    )!;
    const middle = chart.lines[1].points[0].x;

    expect(nearestPoint(chart.lines, middle)?.point.session.workout_id).toBe('c-8');
    expect(nearestPoint(chart.lines, middle, 'a')?.line.machine.template_id).toBe('a');
    expect(nearestPoint(chart.lines, middle, 'none')).toBeNull();
  });

  it('draws nothing for bodyweight-only history', () => {
    expect(loadChart([machine('a')], [session('a', 1, null)], BOX, STYLES)).toBeNull();
  });
});
