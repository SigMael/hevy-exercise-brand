import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { I18n, TranslatePipe } from '../../core/i18n';
import { Machine, Session } from '../../core/models';
import { setMarkers } from './exercise-page.model';
import { machineLabel } from './machine-label';

/**
 * What logging this exercise could look like: the machine is picked on the exercise, and
 * the "previous" column comes from the last session on that machine, not on another one.
 */
@Component({
  selector: 'app-logging-preview',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mock" aria-hidden="false">
      <div class="head">
        <strong>{{ exercise() }}</strong>
        <span class="pills">
          @if (unilateral()) {
            <span class="machine">{{ 'mode.unilateral' | t }}</span>
          }
          <span class="machine">{{ label() }} ▾</span>
        </span>
      </div>
      <table>
        <thead>
          <tr>
            <th scope="col">{{ 'exercise.set' | t }}</th>
            <th scope="col">{{ 'exercise.previous' | t }}</th>
            <th scope="col">kg</th>
            <th scope="col">{{ 'exercise.reps' | t }}</th>
          </tr>
        </thead>
        <tbody>
          @for (set of previous()?.sets ?? []; track $index; let i = $index) {
            <tr>
              <td class="marker" [class.warmup]="markers()[i] === 'W'">{{ markers()[i] }}</td>
              <td class="previous">
                {{ setText(set.weight_kg, set.reps) }}
                @if (set.side !== 'both') {
                  <span class="side">{{ $any('sides.short.' + set.side) | t }}</span>
                }
              </td>
              <td class="empty"></td>
              <td class="empty"></td>
            </tr>
          } @empty {
            <tr>
              <td>1</td>
              <td class="previous">–</td>
              <td class="empty"></td>
              <td class="empty"></td>
            </tr>
          }
        </tbody>
      </table>
    </div>
    <p class="note">
      @if (previous(); as p) {
        {{ 'exercise.previousNote' | t: { machine: label(), date: day(p.start_time) } }}
      } @else {
        {{ 'exercise.previousNone' | t: { machine: label() } }}
      }
    </p>
  `,
  styles: `
    .mock {
      padding: 14px;
      border-radius: 12px;
      background: var(--surface-2);
    }
    .head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 10px;
    }
    .pills {
      display: flex;
      gap: 6px;
    }
    .side {
      color: var(--text-secondary);
      font-size: 12px;
    }
    .machine {
      padding: 4px 10px;
      border-radius: 999px;
      background: var(--surface-1);
      box-shadow: 0 0 0 1px var(--border);
      font-size: 13px;
      font-weight: 600;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 14px;
      text-align: center;
    }
    th {
      padding: 4px;
      color: var(--text-secondary);
      font-size: 12px;
      font-weight: 400;
    }
    td {
      padding: 6px 4px;
    }
    .marker {
      font-weight: 600;
    }
    .warmup {
      color: var(--text-secondary);
    }
    .previous {
      color: var(--text-secondary);
      white-space: nowrap;
    }
    .empty::after {
      display: inline-block;
      width: 44px;
      height: 22px;
      border-radius: 6px;
      background: var(--surface-1);
      content: '';
    }
    .note {
      margin: 10px 0 0;
    }
  `,
})
export class LoggingPreview {
  private readonly i18n = inject(I18n);

  readonly exercise = input.required<string>();
  readonly machine = input.required<Machine>();
  /** The last session on this machine, if any. */
  /** Sets done on one side: "previous" comes from those only. */
  readonly unilateral = input(false);
  readonly previous = input.required<Session | null>();

  protected readonly markers = computed(() => setMarkers(this.previous()?.sets ?? []));
  protected readonly label = computed(() => machineLabel(this.machine(), this.i18n));

  protected setText(weight: number | null, reps: number | null): string {
    const r = reps ?? 0;
    return weight === null ? `${r}` : `${this.i18n.number(weight)} kg × ${r}`;
  }

  protected day(time: string): string {
    return new Date(time).toLocaleDateString(this.i18n.lang(), { day: 'numeric', month: 'long' });
  }
}
