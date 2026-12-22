import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { brandColor } from '../../core/brand-colors';
import { TranslatePipe } from '../../core/i18n';
import { BrandGroup, KnownBrand, Variant } from '../../core/models';
import { BrandSelect } from '../../ui/brand-select';
import { BrandTag } from '../../ui/brand-tag';

/** One movement and its copies, one per machine brand, each brand open to correction. */
@Component({
  selector: 'app-group-card',
  imports: [TranslatePipe, RouterLink, BrandTag, BrandSelect],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let g = group();
    <article class="card">
      <header>
        <h2>{{ g.base }}</h2>
        <span class="badge">{{ 'duplicates.variants' | t: { n: g.variants.length } }}</span>
      </header>
      <p class="note">
        @if (g.standard; as standard) {
          {{ 'duplicates.standard' | t: { title: standard.title } }}
        } @else {
          {{ 'duplicates.noStandard' | t }}
        }
      </p>
      <ul>
        @for (variant of g.variants; track variant.template_id) {
          <li>
            <span class="title">{{ variant.title }}</span>
            @if (editing()) {
              <app-brand-select
                [templateId]="variant.template_id"
                [title]="variant.title"
                [known]="known()"
                [chosen]="chosen(variant)"
                (saved)="changed.emit()"
              />
            } @else {
              <app-brand-tag
                [name]="variant.brand?.brand_name ?? null"
                [line]="variant.brand?.line ?? null"
                [color]="color(variant)"
              />
            }
          </li>
        }
      </ul>
      <div class="actions">
        <a class="open" [routerLink]="['/groups', g.key]">{{ 'history.open' | t }} →</a>
        <button
          type="button"
          class="link-button"
          [attr.aria-pressed]="editing()"
          (click)="editing.set(!editing())"
        >
          {{ (editing() ? 'brands.done' : 'brands.fix') | t }}
        </button>
      </div>
    </article>
  `,
  styles: `
    header {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
    }
    h2 {
      margin: 0 0 8px;
    }
    .note {
      margin: 0 0 12px;
    }
    ul {
      display: grid;
      gap: 8px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 4px 12px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-top: 12px;
    }
    .open {
      color: var(--link);
      font-weight: 600;
    }
  `,
})
export class GroupCard {
  readonly group = input.required<BrandGroup>();
  /** Colour slot of each brand, by brand id. */
  readonly colors = input<Record<string, number>>({});
  readonly known = input<KnownBrand[]>([]);
  /** A brand was changed: the page reads the exercises again. */
  readonly changed = output<void>();

  protected readonly editing = signal(false);

  protected color(variant: Variant): string {
    return brandColor(variant.brand, this.colors());
  }

  protected chosen(variant: Variant): string | null | undefined {
    if (!variant.chosen) return undefined;
    return variant.brand?.brand_id ?? null;
  }
}
