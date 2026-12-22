import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';

import { BrandOption, BrandPick, fold } from '../core/brand-pick';
import { TranslatePipe } from '../core/i18n';
import { Swatch } from './swatch';

/** The brands as large chips, searchable, with a new brand one tap away. */
@Component({
  selector: 'app-brand-picker',
  imports: [TranslatePipe, Swatch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2>{{ 'picker.title' | t }}</h2>
    <p class="note exercise">{{ exercise() }}</p>
    <input
      type="search"
      enterkeyhint="done"
      [placeholder]="'picker.search' | t"
      [attr.aria-label]="'picker.search' | t"
      [value]="query()"
      (input)="query.set($any($event.target).value)"
      (keydown.enter)="createFromQuery()"
    />
    @if (yours().length) {
      <h3>{{ 'picker.yours' | t }}</h3>
      <div class="chips">
        @for (option of yours(); track option.id) {
          <button
            type="button"
            class="chip"
            [attr.aria-pressed]="option.id === current()"
            (click)="picked.emit({ kind: 'brand', id: option.id })"
          >
            <app-swatch [color]="option.color" />{{ option.name }}
            <span class="count">{{ option.used }}</span>
          </button>
        }
      </div>
    }
    @if (others().length) {
      <h3>{{ 'picker.others' | t }}</h3>
      <div class="chips">
        @for (option of others(); track option.id) {
          <button
            type="button"
            class="chip"
            [attr.aria-pressed]="option.id === current()"
            (click)="picked.emit({ kind: 'brand', id: option.id })"
          >
            <app-swatch [color]="option.color" />{{ option.name }}
          </button>
        }
      </div>
    }
    @if (newName(); as name) {
      <button type="button" class="chip new" (click)="picked.emit({ kind: 'new', name })">
        + {{ 'picker.create' | t: { name } }}
      </button>
    }
    <div class="other">
      <button
        type="button"
        class="chip"
        [attr.aria-pressed]="current() === null"
        (click)="picked.emit({ kind: 'none' })"
      >
        {{ 'brands.noBrand' | t }}
      </button>
      @if (chosen()) {
        <button type="button" class="chip" (click)="picked.emit({ kind: 'title' })">
          {{ 'brands.fromTitle' | t }}
        </button>
      }
    </div>
  `,
  styles: `
    h2 {
      margin: 0;
    }
    h3 {
      margin: 16px 0 8px;
      color: var(--text-secondary);
      font-size: 13px;
      font-weight: 600;
    }
    .exercise {
      margin: 4px 0 12px;
    }
    input {
      box-sizing: border-box;
      width: 100%;
      min-height: 44px;
      padding: 8px 12px;
      border: 1px solid var(--border);
      border-radius: 10px;
      background: var(--surface-2);
      color: var(--text-primary);
      font: inherit;
      font-size: 16px;
    }
    .chips,
    .other {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .other {
      margin-top: 16px;
      padding-top: 16px;
      border-top: 1px solid var(--border);
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      padding: 0 14px;
      border-radius: 999px;
      font-size: 15px;
    }
    .chip[aria-pressed='true'] {
      border-color: var(--text-primary);
      box-shadow: inset 0 0 0 1px var(--text-primary);
      font-weight: 600;
    }
    .count {
      color: var(--text-secondary);
      font-size: 13px;
    }
    .new {
      margin-top: 12px;
      border-style: dashed;
      color: var(--link);
      font-weight: 600;
    }
  `,
})
export class BrandPicker {
  readonly exercise = input.required<string>();
  readonly options = input.required<BrandOption[]>();
  /** The exercise's brand id; `null` for none; left out for several exercises. */
  readonly current = input<string | null | undefined>(undefined);
  /** The user chose this exercise's brand, so it can go back to its title. */
  readonly chosen = input(false);
  readonly picked = output<BrandPick>();

  protected readonly query = signal('');
  private readonly matching = computed(() => {
    const query = fold(this.query().trim());
    return query
      ? this.options().filter((option) => fold(option.name).includes(query))
      : this.options();
  });
  protected readonly yours = computed(() => this.matching().filter((o) => o.used > 0));
  protected readonly others = computed(() => this.matching().filter((o) => o.used === 0));
  /** What was typed, when no brand has exactly that name. */
  protected readonly newName = computed(() => {
    const name = this.query().trim();
    const taken = this.options().some((o) => fold(o.name) === fold(name));
    return name && !taken ? name : null;
  });

  protected createFromQuery(): void {
    const name = this.newName();
    if (name) this.picked.emit({ kind: 'new', name });
  }
}
