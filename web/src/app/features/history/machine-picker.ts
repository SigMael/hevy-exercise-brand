import { ChangeDetectionStrategy, Component, inject, input, model } from '@angular/core';

import { I18n, TranslatePipe } from '../../core/i18n';
import { Machine } from '../../core/models';
import { machineColor } from './load-chart.model';
import { ALL_MACHINES } from './exercise-page.model';
import { machineLabel } from './machine-label';

/** The control the proposal adds to an exercise: which machine it is done on. */
@Component({
  selector: 'app-machine-picker',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="picker" role="radiogroup" [attr.aria-label]="'exercise.machine' | t">
      <span class="label">{{ 'exercise.machine' | t }}</span>
      @for (machine of machines(); track machine.template_id; let i = $index) {
        <button
          type="button"
          role="radio"
          [attr.aria-checked]="selected() === machine.template_id"
          [class.selected]="selected() === machine.template_id"
          (click)="selected.set(machine.template_id)"
        >
          <span class="swatch" [style.background]="color(i)"></span>
          {{ label(machine) }}
        </button>
      }
      <button
        type="button"
        role="radio"
        [attr.aria-checked]="selected() === all"
        [class.selected]="selected() === all"
        (click)="selected.set(all)"
      >
        {{ 'exercise.allMachines' | t }}
      </button>
    </div>
  `,
  styles: `
    .picker {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }
    .label {
      margin-right: 4px;
      color: var(--text-secondary);
      font-size: 13px;
    }
    button {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      border-radius: 999px;
      font-size: 13px;
    }
    button.selected {
      border-color: var(--text-primary);
      font-weight: 600;
    }
    .swatch {
      width: 10px;
      height: 10px;
      border-radius: 50%;
    }
  `,
})
export class MachinePicker {
  private readonly i18n = inject(I18n);

  readonly machines = input.required<Machine[]>();
  readonly selected = model.required<string>();

  protected readonly all = ALL_MACHINES;
  protected readonly color = machineColor;

  protected label(machine: Machine): string {
    return machineLabel(machine, this.i18n);
  }
}
