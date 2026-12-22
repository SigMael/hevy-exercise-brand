import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** The mark that names a series' colour: a dot, a ring for a dashed series. */
@Component({
  selector: 'app-swatch',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '',
  host: {
    'aria-hidden': 'true',
    '[style.background]': 'dashed() ? "transparent" : color()',
    '[style.border-color]': 'color()',
  },
  styles: `
    :host {
      display: inline-block;
      flex: none;
      box-sizing: border-box;
      width: 10px;
      height: 10px;
      border: 2px solid;
      border-radius: 50%;
    }
  `,
})
export class Swatch {
  readonly color = input.required<string>();
  readonly dashed = input(false);
}
