import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { TranslatePipe } from '../core/i18n';
import { Swatch } from './swatch';

/** A brand as a tag: its colour as a dot and a tint, its name in text colour. */
@Component({
  selector: 'app-brand-tag',
  imports: [Swatch, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (name(); as name) {
      <app-swatch [color]="color()" />
      <span>{{ name }}</span>
      @if (line()) {
        <span class="line">· {{ line() }}</span>
      }
    } @else {
      <span>{{ 'duplicates.noBrand' | t }}</span>
    }
  `,
  host: {
    '[class.none]': '!name()',
    '[style.--tag]': 'color()',
  },
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 10px;
      border: 1px solid color-mix(in srgb, var(--tag) 45%, transparent);
      border-radius: 999px;
      background: color-mix(in srgb, var(--tag) 14%, var(--surface-1));
      color: var(--text-primary);
      font-size: 12px;
      font-weight: 600;
      white-space: nowrap;
    }
    :host(.none) {
      border-color: var(--border);
      background: var(--surface-2);
      color: var(--text-secondary);
      font-weight: 400;
    }
    .line {
      font-weight: 400;
    }
  `,
})
export class BrandTag {
  readonly name = input<string | null>(null);
  readonly line = input<string | null>(null);
  readonly color = input('var(--text-secondary)');
}
