import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { I18n, TranslatePipe } from './core/i18n';
import { Toasts } from './core/toasts';

/** The shell: a slim top bar, the page, tabs at the bottom on phones, and toasts. */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header>
      <a class="brand" routerLink="/">{{ 'app.name' | t }}</a>
      <button
        type="button"
        class="lang"
        [attr.aria-label]="'nav.languageLabel' | t"
        (click)="i18n.toggle()"
      >
        {{ i18n.lang() === 'fr' ? 'EN' : 'FR' }}
      </button>
    </header>
    <nav class="tabs" [attr.aria-label]="'nav.tabs' | t">
      <a
        routerLink="/"
        [class.active]="!brandsTab.isActive"
        [attr.aria-current]="brandsTab.isActive ? null : 'page'"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 6h16M4 12h16M4 18h10" />
        </svg>
        {{ 'nav.movements' | t }}
      </a>
      <a
        routerLink="/brands"
        routerLinkActive="active"
        ariaCurrentWhenActive="page"
        #brandsTab="routerLinkActive"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 12V4h8l10 10-8 8L3 12z" />
          <circle cx="7.5" cy="8.5" r="1.5" />
        </svg>
        {{ 'nav.brands' | t }}
      </a>
    </nav>
    <main>
      <router-outlet />
    </main>
    <footer>{{ 'app.independent' | t }}</footer>
    @if (toasts.current(); as toast) {
      <div class="toast" role="status">
        <span>{{ toast.message }}</span>
        @if (toast.action; as action) {
          <button type="button" (click)="toasts.runAction()">{{ action.label }}</button>
        }
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
      max-width: 760px;
      margin: 0 auto;
      padding: 12px 16px calc(88px + env(safe-area-inset-bottom));
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 16px;
    }
    .brand {
      color: inherit;
      font-weight: 700;
      text-decoration: none;
    }
    .lang {
      min-width: 44px;
      min-height: 44px;
      border-radius: 999px;
      font-size: 13px;
      font-weight: 600;
    }
    footer {
      margin-top: 40px;
      color: var(--text-secondary);
      font-size: 12px;
      text-align: center;
    }
    .tabs {
      position: fixed;
      right: 0;
      bottom: 0;
      left: 0;
      z-index: 10;
      display: grid;
      grid-template-columns: 1fr 1fr;
      padding: 6px 8px env(safe-area-inset-bottom);
      border-top: 1px solid var(--border);
      background: color-mix(in srgb, var(--surface-1) 92%, transparent);
      backdrop-filter: blur(12px);
    }
    .tabs a {
      display: grid;
      justify-items: center;
      gap: 2px;
      min-height: 52px;
      padding-top: 6px;
      color: var(--text-secondary);
      font-size: 12px;
      text-decoration: none;
    }
    .tabs a.active {
      color: var(--text-primary);
      font-weight: 600;
    }
    .tabs svg {
      width: 24px;
      height: 24px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .tabs circle {
      fill: currentColor;
      stroke: none;
    }
    .toast {
      position: fixed;
      right: 16px;
      bottom: calc(80px + env(safe-area-inset-bottom));
      left: 16px;
      z-index: 20;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      max-width: 520px;
      margin: 0 auto;
      padding: 4px 4px 4px 16px;
      min-height: 52px;
      border-radius: 12px;
      background: var(--accent);
      color: var(--on-accent);
      font-size: 14px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
    }
    .toast button {
      flex: none;
      min-height: 44px;
      border: 0;
      background: none;
      color: inherit;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .toast button:hover {
      background: rgba(127, 127, 127, 0.2);
    }
    /* On wide screens the tabs sit at the top, under the bar. */
    @media (min-width: 720px) {
      :host {
        padding-bottom: 24px;
      }
      .tabs {
        position: static;
        display: flex;
        gap: 24px;
        margin: -4px 0 20px;
        padding: 0;
        border: 0;
        border-bottom: 1px solid var(--border);
        background: none;
        backdrop-filter: none;
      }
      .tabs a {
        display: flex;
        align-items: center;
        gap: 6px;
        min-height: 44px;
        padding: 0;
        border-bottom: 2px solid transparent;
        font-size: 14px;
      }
      .tabs a.active {
        border-bottom-color: var(--text-primary);
      }
      .tabs svg {
        width: 18px;
        height: 18px;
      }
      .toast {
        bottom: 24px;
      }
    }
  `,
})
export class App {
  protected readonly i18n = inject(I18n);
  protected readonly toasts = inject(Toasts);
}
