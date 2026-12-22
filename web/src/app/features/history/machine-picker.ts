import { ChangeDetectionStrategy, Component, inject, input, model } from '@angular/core';

import { I18n, TranslatePipe } from '../../core/i18n';
import { MachineStyle } from '../../core/brand-colors';
import { Machine } from '../../core/models';
import { Swatch } from '../../ui/swatch';
import { ALL_MACHINES } from './exercise-page.model';
import { machineLabel } from './machine-label';

/** The control the proposal adds to an exercise: which machine it is done on. */
@Component({
  selector: 'app-machine-picker',
  imports: [TranslatePipe, Swatch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="picker" role="radiogroup" [attr.aria-label]="'exercise.machine' | t">
      <span class="label">{{ 'exercise.machine' | t }}</span>
      @for (machine of machines(); track machine.template_id) {
        <button
          type="button"
          role="radio"
          [attr.aria-checked]="selected() === machine.template_id"
          [class.selected]="selected() === machine.template_id"
          (click)="selected.set(machine.template_id)"
        >
          @if (styles().get(machine.template_id); as style) {
            <app-swatch [color]="style.color" [dashed]="style.dashed" />
          }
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
  `,
})
export class MachinePicker {
  private readonly i18n = inject(I18n);

  readonly machines = input.required<Machine[]>();
  readonly selected = model.required<string>();
  /** Colour of each machine, by template id. */
  readonly styles = input.required<Map<string, MachineStyle>>();

  protected readonly all = ALL_MACHINES;

  protected label(machine: Machine): string {
    return machineLabel(machine, this.i18n);
  }
}
