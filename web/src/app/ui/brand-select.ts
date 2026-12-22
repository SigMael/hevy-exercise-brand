import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

import { Api } from '../core/api';
import { TranslatePipe } from '../core/i18n';
import { KnownBrand } from '../core/models';

/** As the title says. */
export const FROM_TITLE = '';
/** No brand, whatever the title says. */
export const NO_BRAND = '-';

/** Changes the brand of one exercise, saved at once. */
@Component({
  selector: 'app-brand-select',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <select
      [attr.aria-label]="'brands.choose' | t: { title: title() }"
      [disabled]="saving()"
      (change)="choose($any($event.target).value)"
    >
      <option [value]="fromTitle" [selected]="value() === fromTitle">
        {{ 'brands.fromTitle' | t }}
      </option>
      <option [value]="noBrand" [selected]="value() === noBrand">{{ 'brands.noBrand' | t }}</option>
      @for (brand of known(); track brand.id) {
        <option [value]="brand.id" [selected]="value() === brand.id">{{ brand.name }}</option>
      }
    </select>
    @if (failed()) {
      <span class="failure" role="alert">{{ 'problem.ours' | t }}</span>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    select {
      max-width: 180px;
      padding: 4px 6px;
      border: 1px solid var(--border);
      border-radius: 8px;
      background: var(--surface-1);
      color: var(--text-primary);
      font: inherit;
      font-size: 13px;
    }
    .failure {
      color: var(--text-secondary);
      font-size: 12px;
    }
  `,
})
export class BrandSelect {
  private readonly api = inject(Api);

  readonly templateId = input.required<string>();
  readonly title = input.required<string>();
  readonly known = input.required<KnownBrand[]>();
  /** The brand the user chose, `null` for none; left out when the title decides. */
  readonly chosen = input<string | null | undefined>(undefined);
  /** Once saved: the page reads the exercises again. */
  readonly saved = output<void>();

  protected readonly fromTitle = FROM_TITLE;
  protected readonly noBrand = NO_BRAND;
  protected readonly saving = signal(false);
  protected readonly failed = signal(false);
  protected readonly value = computed(() => {
    const chosen = this.chosen();
    return chosen === undefined ? FROM_TITLE : (chosen ?? NO_BRAND);
  });

  protected choose(value: string): void {
    const request =
      value === FROM_TITLE
        ? this.api.forgetBrandChoice(this.templateId())
        : this.api.chooseBrand(this.templateId(), value === NO_BRAND ? null : value);
    this.saving.set(true);
    this.failed.set(false);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.saved.emit();
      },
      error: () => {
        this.saving.set(false);
        this.failed.set(true);
      },
    });
  }
}
