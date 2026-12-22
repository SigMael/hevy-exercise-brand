import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import { brandColor } from '../../core/brand-colors';
import { TranslatePipe } from '../../core/i18n';
import { BrandGroup, Variant } from '../../core/models';
import { BrandTag } from '../../ui/brand-tag';

/** One movement and its copies, one per machine brand; a tap on a brand changes it. */
@Component({
  selector: 'app-group-card',
  imports: [TranslatePipe, RouterLink, BrandTag],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let g = group();
    <article class="card">
      <a class="head" [routerLink]="['/groups', g.key]">
        <span>
          <h2>{{ g.base }}</h2>
          <span class="note">
            {{ 'duplicates.variants' | t: { n: g.variants.length } }} ·
            @if (g.standard) {
              {{ 'duplicates.hasStandard' | t }}
            } @else {
              {{ 'duplicates.noStandard' | t }}
            }
          </span>
        </span>
        <span class="chevron" aria-hidden="true">›</span>
      </a>
      <ul>
        @for (variant of g.variants; track variant.template_id) {
          <li>
            <button
              type="button"
              class="variant"
              [attr.aria-label]="'picker.change' | t: { title: variant.title }"
              (click)="edit.emit(variant)"
            >
              <span class="title">{{ variant.title }}</span>
              <app-brand-tag
                [name]="variant.brand?.brand_name ?? null"
                [line]="variant.brand?.line ?? null"
                [color]="color(variant)"
              />
            </button>
          </li>
        }
      </ul>
    </article>
  `,
  styles: `
    .card {
      padding: 0;
      overflow: hidden;
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      min-height: 44px;
      padding: 16px 16px 12px;
      color: inherit;
      text-decoration: none;
    }
    h2 {
      margin: 0 0 2px;
    }
    .head .note {
      margin: 0;
    }
    .chevron {
      color: var(--text-secondary);
      font-size: 28px;
      line-height: 1;
    }
    ul {
      margin: 0;
      padding: 0 0 6px;
      list-style: none;
    }
    .variant {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      width: 100%;
      min-height: 48px;
      padding: 6px 16px;
      border: 0;
      border-top: 1px solid var(--border);
      border-radius: 0;
      background: none;
      text-align: left;
      font-size: 15px;
    }
    .title {
      min-width: 0;
      overflow-wrap: anywhere;
    }
  `,
})
export class GroupCard {
  readonly group = input.required<BrandGroup>();
  /** Colour slot of each brand, by brand id. */
  readonly colors = input<Record<string, number>>({});
  /** The user tapped a copy to change its brand. */
  readonly edit = output<Variant>();

  protected color(variant: Variant): string {
    return brandColor(variant.brand, this.colors());
  }
}
