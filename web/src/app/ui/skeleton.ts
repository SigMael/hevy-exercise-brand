import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { TranslatePipe } from '../core/i18n';

/** Grey shapes where the page will be, while Hevy is read. Said in words to screen readers. */
@Component({
  selector: 'app-skeleton',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="visually-hidden" role="status">{{ 'duplicates.loading' | t }}</span>
    <div class="title" aria-hidden="true"></div>
    @if (chart()) {
      <div class="block chart" aria-hidden="true"></div>
    }
    <div class="block card" aria-hidden="true">
      @for (row of rowList(); track row) {
        <div class="row" [style.width.%]="row % 3 === 0 ? 60 : row % 3 === 1 ? 85 : 72"></div>
      }
    </div>
  `,
  styles: `
    :host {
      display: grid;
      gap: 16px;
    }
    .title,
    .row,
    .chart {
      border-radius: 8px;
      background: linear-gradient(
        90deg,
        var(--surface-2) 25%,
        color-mix(in srgb, var(--surface-2) 40%, var(--surface-1)) 50%,
        var(--surface-2) 75%
      );
      background-size: 200% 100%;
      animation: shimmer 1.4s linear infinite;
    }
    .title {
      width: 70%;
      height: 28px;
    }
    .chart {
      height: 200px;
    }
    .card {
      display: grid;
      gap: 18px;
    }
    .row {
      height: 16px;
    }
    @keyframes shimmer {
      to {
        background-position: -200% 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .title,
      .row,
      .chart {
        animation: none;
      }
    }
  `,
})
export class Skeleton {
  readonly rows = input(4);
  readonly chart = input(false);
  protected readonly rowList = computed(() => Array.from({ length: this.rows() }, (_, i) => i));
}
