import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';

/**
 * A panel that rises from the bottom of the screen, within reach of the thumb; centred on
 * wide screens. A native modal dialog: focus stays inside, Escape and the backdrop close it.
 */
@Component({
  selector: 'app-sheet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialog
      [attr.aria-label]="label()"
      (close)="closed.emit()"
      (click)="closeOnBackdrop($event)"
    >
      <div class="grab" aria-hidden="true"></div>
      @if (open()) {
        <ng-content />
      }
    </dialog>
  `,
  styles: `
    dialog {
      box-sizing: border-box;
      width: 100%;
      max-width: 560px;
      max-height: 85dvh;
      margin: auto auto 0;
      padding: 8px 16px calc(20px + env(safe-area-inset-bottom));
      overflow-y: auto;
      border: 0;
      border-radius: 18px 18px 0 0;
      background: var(--surface-1);
      color: var(--text-primary);
      box-shadow: 0 -8px 32px rgba(0, 0, 0, 0.2);
      overscroll-behavior: contain;
    }
    dialog[open] {
      animation: rise 180ms ease-out;
    }
    dialog::backdrop {
      background: rgba(0, 0, 0, 0.45);
    }
    .grab {
      width: 36px;
      height: 4px;
      margin: 0 auto 12px;
      border-radius: 2px;
      background: var(--border);
    }
    @media (min-width: 720px) {
      dialog {
        margin: auto;
        border-radius: 18px;
      }
      .grab {
        display: none;
      }
    }
    @keyframes rise {
      from {
        transform: translateY(24px);
        opacity: 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      dialog[open] {
        animation: none;
      }
    }
  `,
})
export class Sheet {
  readonly open = input.required<boolean>();
  /** What the sheet is about, for screen readers. */
  readonly label = input.required<string>();
  readonly closed = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    effect(() => {
      const dialog = this.dialog().nativeElement;
      if (this.open() && !dialog.open) {
        // Test DOMs may lack showModal.
        if (typeof dialog.showModal === 'function') dialog.showModal();
        else dialog.setAttribute('open', '');
      } else if (!this.open() && dialog.open) {
        this.close(dialog);
      }
    });
  }

  /** A click on the dialog itself, not its content, is a click on the backdrop. */
  protected closeOnBackdrop(event: MouseEvent): void {
    const dialog = this.dialog().nativeElement;
    if (event.target === dialog) this.close(dialog);
  }

  private close(dialog: HTMLDialogElement): void {
    if (typeof dialog.close === 'function') {
      dialog.close();
    } else {
      dialog.removeAttribute('open');
      this.closed.emit();
    }
  }
}
