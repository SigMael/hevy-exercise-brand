import { MachineStyle, NO_BRAND_COLOR } from '../../core/brand-colors';
import { Machine, Session } from '../../core/models';

export interface Box {
  width: number;
  height: number;
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface Point {
  x: number;
  y: number;
  session: Session;
}

export interface Line {
  machine: Machine;
  color: string;
  dashed: boolean;
  points: Point[];
  /** SVG path through the points. */
  path: string;
  /** Where the direct label goes, moved apart from the others. */
  labelY: number;
}

export interface Tick {
  position: number;
  value: number;
}

export interface DateTick {
  position: number;
  time: number;
}

export interface LoadChart {
  lines: Line[];
  yTicks: Tick[];
  xTicks: DateTick[];
}

/** Space kept between two direct labels, in chart units. */
const LABEL_GAP = 14;

/**
 * Top-set weight over time, one line per machine that has weighted sessions, in the style
 * of its brand (`styles`, by template id) whatever the other machines are.
 */
export function loadChart(
  machines: Machine[],
  sessions: Session[],
  box: Box,
  styles: Map<string, MachineStyle>,
): LoadChart | null {
  const weighted = sessions.filter((s) => s.top_set.weight_kg !== null);
  if (!weighted.length) return null;

  const times = weighted.map((s) => Date.parse(s.start_time));
  const weights = weighted.map((s) => s.top_set.weight_kg!);
  const [minTime, maxTime] = [Math.min(...times), Math.max(...times)];
  const yTicks = niceTicks(0, Math.max(...weights));
  const yMax = yTicks[yTicks.length - 1];

  const plotWidth = box.width - box.left - box.right;
  const plotHeight = box.height - box.top - box.bottom;
  const x = (time: number) =>
    box.left +
    (maxTime === minTime ? plotWidth / 2 : ((time - minTime) / (maxTime - minTime)) * plotWidth);
  const y = (weight: number) => box.top + plotHeight - (weight / yMax) * plotHeight;

  const lines: Line[] = machines
    .map((machine) => {
      const points = weighted
        .filter((s) => s.template_id === machine.template_id)
        .map((session) => ({
          x: x(Date.parse(session.start_time)),
          y: y(session.top_set.weight_kg!),
          session,
        }));
      const path = points.map((p, i) => `${i ? 'L' : 'M'}${round(p.x)},${round(p.y)}`).join('');
      const style = styles.get(machine.template_id) ?? { color: NO_BRAND_COLOR, dashed: false };
      return { machine, ...style, points, path, labelY: 0 };
    })
    .filter((line) => line.points.length > 0);
  spreadLabels(lines, box.top, box.height - box.bottom);

  return {
    lines,
    yTicks: yTicks.map((value) => ({ position: y(value), value })),
    xTicks: dateTicks(minTime, maxTime).map((time) => ({ position: x(time), time })),
  };
}

/**
 * The point closest to `x` (chart units) on the lines of `machine`, or of all lines for
 * `all`: what a finger dragged across the chart points at.
 */
export function nearestPoint(
  lines: Line[],
  x: number,
  machine = 'all',
): { line: Line; point: Point } | null {
  let best: { line: Line; point: Point } | null = null;
  for (const line of lines) {
    if (machine !== 'all' && line.machine.template_id !== machine) continue;
    for (const point of line.points) {
      if (!best || Math.abs(point.x - x) < Math.abs(best.point.x - x)) best = { line, point };
    }
  }
  return best;
}

/** Round steps (1, 2, 2.5 or 5 times a power of ten) from `min` to at least `max`, at most `count` + 1 of them. */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (max <= min) return [min, min + 1];
  const power = 10 ** Math.floor(Math.log10((max - min) / count));
  const step = [1, 2, 2.5, 5, 10]
    .map((m) => m * power)
    .find((s) => Math.ceil((max - min) / s) <= count + 1)!;
  const intervals = Math.ceil((max - min) / step);
  return Array.from({ length: intervals + 1 }, (_, i) => Number((min + i * step).toFixed(6)));
}

/** The first and last days, and one or two in between when they are far apart. */
export function dateTicks(min: number, max: number): number[] {
  if (max === min) return [min];
  const between =
    max - min > 60 * 86_400_000 ? [min + (max - min) / 3, min + (2 * (max - min)) / 3] : [];
  return [min, ...between, max];
}

/** Direct labels at the end of each line, pushed apart so that none overlaps. */
export function spreadLabels(lines: Line[], top: number, bottom: number): void {
  const byEnd = [...lines].sort((a, b) => a.points.at(-1)!.y - b.points.at(-1)!.y);
  let previous = -Infinity;
  for (const line of byEnd) {
    line.labelY = Math.max(line.points.at(-1)!.y, previous + LABEL_GAP, top);
    previous = line.labelY;
  }
  // Pushed past the bottom: move the stack up as one.
  const overflow = previous - bottom;
  if (overflow > 0) byEnd.forEach((line) => (line.labelY -= overflow));
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}
