import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';

import { I18n, TranslatePipe } from '../../core/i18n';
import { MachineStyle } from '../../core/brand-colors';
import { Machine, Session } from '../../core/models';
import { Swatch } from '../../ui/swatch';
import { Box, Point, loadChart } from './load-chart.model';
import { machineLabel } from './machine-label';

const HEIGHT = 240;
/** Below this width, end labels would crowd the lines: the legend names them alone. */
const END_LABELS_MIN_WIDTH = 480;
const END_LABELS_SPACE = 150;

/** Heaviest set of each session over time, one line per machine, with a hover tooltip. */
@Component({
  selector: 'app-load-chart',
  imports: [TranslatePipe, Swatch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (chart(); as c) {
      <ul class="legend">
        @for (line of c.lines; track line.machine.template_id) {
          <li>
            <app-swatch [color]="line.color" [dashed]="line.dashed" />{{ label(line.machine) }}
          </li>
        }
      </ul>
      <div class="plot">
        <svg
          [attr.viewBox]="'0 0 ' + box().width + ' ' + box().height"
          role="img"
          [attr.aria-label]="'history.chartLabel' | t"
          (mouseleave)="hovered.set(null)"
        >
          @for (tick of c.yTicks; track tick.value) {
            <line
              class="grid"
              [attr.x1]="box().left"
              [attr.x2]="box().width - box().right"
              [attr.y1]="tick.position"
              [attr.y2]="tick.position"
            />
            <text
              class="axis"
              [attr.x]="box().left - 6"
              [attr.y]="tick.position"
              text-anchor="end"
              dominant-baseline="middle"
            >
              {{ tick.value }}
            </text>
          }
          @for (tick of c.xTicks; track tick.time; let first = $first; let last = $last) {
            <text
              class="axis"
              [attr.x]="tick.position"
              [attr.y]="box().height - 8"
              [attr.text-anchor]="first ? 'start' : last ? 'end' : 'middle'"
            >
              {{ day(tick.time) }}
            </text>
          }
          @for (line of c.lines; track line.machine.template_id) {
            <g [class.faded]="isFaded(line.machine)">
              <path
                class="line"
                [attr.d]="line.path"
                [attr.stroke]="line.color"
                [attr.stroke-dasharray]="line.dashed ? '6 4' : null"
              />
              @for (point of line.points; track point.session.workout_id) {
                <circle
                  class="dot"
                  [attr.cx]="point.x"
                  [attr.cy]="point.y"
                  r="4"
                  [attr.fill]="line.dashed ? 'var(--surface-1)' : line.color"
                  [attr.stroke]="line.dashed ? line.color : null"
                />
                <circle
                  class="hit"
                  [attr.cx]="point.x"
                  [attr.cy]="point.y"
                  r="12"
                  (mouseenter)="hovered.set({ point, machine: line.machine })"
                />
              }
              @if (endLabels()) {
                <text
                  class="end-label"
                  [attr.x]="box().width - box().right + 10"
                  [attr.y]="line.labelY"
                  dominant-baseline="middle"
                >
                  {{ label(line.machine) }}
                </text>
              }
            </g>
          }
        </svg>
        @if (hovered(); as h) {
          <div
            class="tooltip"
            role="status"
            [style.left.%]="(h.point.x / box().width) * 100"
            [style.top.%]="(h.point.y / box().height) * 100"
          >
            <strong>{{ label(h.machine) }}</strong>
            <span>{{ day(h.point.session.start_time) }}</span>
            <span>{{
              'history.topSet'
                | t
                  : {
                      kg: h.point.session.top_set.weight_kg ?? 0,
                      reps: h.point.session.top_set.reps ?? 0,
                    }
            }}</span>
          </div>
        }
      </div>
      <p class="note">{{ 'history.chartNote' | t }}</p>
    } @else {
      <p class="note">{{ 'history.noWeights' | t }}</p>
    }
  `,
  styles: `
    .legend {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 16px;
      margin: 0 0 8px;
      padding: 0;
      font-size: 13px;
      list-style: none;
    }
    .legend li {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .plot {
      position: relative;
    }
    :host {
      display: block;
    }
    svg {
      display: block;
      width: 100%;
      height: auto;
      overflow: visible;
    }
    .grid {
      stroke: var(--grid);
      stroke-width: 1;
    }
    .axis {
      fill: var(--text-secondary);
      font-size: 11px;
    }
    .line {
      fill: none;
      stroke-width: 2;
      stroke-linejoin: round;
      stroke-linecap: round;
    }
    .faded {
      opacity: 0.2;
    }
    .dot {
      stroke: var(--surface-1);
      stroke-width: 2;
    }
    .hit {
      fill: transparent;
      cursor: pointer;
    }
    .end-label {
      fill: var(--text-primary);
      font-size: 12px;
    }
    .tooltip {
      position: absolute;
      display: grid;
      gap: 2px;
      padding: 8px 10px;
      border-radius: 8px;
      background: var(--surface-1);
      box-shadow:
        0 0 0 1px var(--border),
        0 4px 12px rgba(0, 0, 0, 0.12);
      font-size: 12px;
      white-space: nowrap;
      pointer-events: none;
      transform: translate(-50%, calc(-100% - 12px));
    }
  `,
})
export class LoadChart {
  private readonly i18n = inject(I18n);

  readonly machines = input.required<Machine[]>();
  readonly sessions = input.required<Session[]>();
  /** Colour of each machine, by template id. */
  readonly styles = input.required<Map<string, MachineStyle>>();
  /** A machine's template id to bring forward, the others faded; `all` for none. */
  readonly selected = input('all');

  /** The chart is drawn at its real width, so that its text keeps its size on a phone. */
  private readonly width = signal(640);
  protected readonly endLabels = computed(
    () => this.width() >= END_LABELS_MIN_WIDTH && this.machines().length <= 4,
  );
  protected readonly box = computed<Box>(() => ({
    width: this.width(),
    height: HEIGHT,
    top: 12,
    right: this.endLabels() ? END_LABELS_SPACE : 12,
    bottom: 28,
    left: 40,
  }));
  protected readonly chart = computed(() =>
    loadChart(this.machines(), this.sessions(), this.box(), this.styles()),
  );
  protected readonly hovered = signal<{ point: Point; machine: Machine } | null>(null);

  constructor() {
    const host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) this.width.set(Math.round(entry.contentRect.width));
    });
    afterNextRender(() => observer.observe(host));
    inject(DestroyRef).onDestroy(() => observer.disconnect());
  }

  protected isFaded(machine: Machine): boolean {
    return this.selected() !== 'all' && this.selected() !== machine.template_id;
  }

  protected label(machine: Machine): string {
    return machineLabel(machine, this.i18n);
  }

  protected kg(weight: number | null): string {
    return this.i18n.number(weight ?? 0);
  }

  protected day(time: number | string): string {
    return new Date(time).toLocaleDateString(this.i18n.lang(), {
      day: 'numeric',
      month: 'short',
      year: '2-digit',
    });
  }
}
