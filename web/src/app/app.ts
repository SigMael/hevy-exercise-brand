import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { I18n, TranslatePipe } from './core/i18n';

/** The shell: a top bar, the page, and who made it. */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header>
      <span class="brand">{{ 'app.name' | t }}</span>
      <button
        type="button"
        class="link-button"
        [attr.aria-label]="'nav.languageLabel' | t"
        (click)="i18n.toggle()"
      >
        {{ 'nav.language' | t }}
      </button>
    </header>
    <main>
      <router-outlet />
    </main>
    <footer>{{ 'app.independent' | t }}</footer>
  `,
  styles: `
    :host {
      display: block;
      max-width: 760px;
      margin: 0 auto;
      padding: 16px;
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 24px;
    }
    .brand {
      font-weight: 700;
    }
    footer {
      margin-top: 40px;
      color: var(--text-secondary);
      font-size: 12px;
      text-align: center;
    }
  `,
})
export class App {
  protected readonly i18n = inject(I18n);
}
