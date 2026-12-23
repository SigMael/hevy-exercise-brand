import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

export interface Segment {
  value: string;
  label: string;
}

/** A few exclusive choices side by side, each a full-height thumb target. */
@Component({
  selector: 'app-segmented',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="track" role="radiogroup" [attr.aria-label]="label()">
      @for (segment of segments(); track segment.value) {
        <button
          type="button"
          role="radio"
          [attr.aria-checked]="value() === segment.value"
          (click)="value.set(segment.value)"
        >
          {{ segment.label }}
        </button>
      }
    </div>
  `,
  styles: `
    .track {
      display: grid;
      grid-auto-columns: minmax(0, 1fr);
      grid-auto-flow: column;
      gap: 2px;
      padding: 2px;
      border-radius: 12px;
      background: var(--surface-2);
    }
    button {
      min-height: 40px;
      padding: 0 8px;
      border: 0;
      border-radius: 10px;
      background: none;
      color: var(--text-secondary);
      font-size: 14px;
    }
    button[aria-checked='true'] {
      background: var(--surface-1);
      color: var(--text-primary);
      font-weight: 600;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15);
    }
  `,
})
export class Segmented {
  readonly segments = input.required<Segment[]>();
  readonly label = input.required<string>();
  readonly value = model.required<string>();
}
