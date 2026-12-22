import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { RouterLink } from '@angular/router';

import { TranslatePipe } from '../../core/i18n';
import { BrandGroup } from '../../core/models';

/** One movement and its copies, one per machine brand. */
@Component({
  selector: 'app-group-card',
  imports: [TranslatePipe, RouterLink],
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
            @if (variant.brand; as brand) {
              <span class="tag">
                {{ brand.brand_name }}
                @if (brand.line) {
                  <span class="line">· {{ brand.line }}</span>
                }
              </span>
            } @else {
              <span class="tag none">{{ 'duplicates.noBrand' | t }}</span>
            }
          </li>
        }
      </ul>
      <a class="open" [routerLink]="['/groups', g.key]">{{ 'history.open' | t }} →</a>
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
    .tag {
      padding: 3px 10px;
      border-radius: 999px;
      background: var(--series-1);
      color: #ffffff;
      font-size: 12px;
      font-weight: 600;
    }
    .tag.none {
      background: var(--surface-2);
      color: var(--text-secondary);
      font-weight: 400;
    }
    .line {
      font-weight: 400;
    }
    .open {
      display: inline-block;
      margin-top: 12px;
      color: var(--link);
      font-weight: 600;
    }
  `,
})
export class GroupCard {
  readonly group = input.required<BrandGroup>();
}
