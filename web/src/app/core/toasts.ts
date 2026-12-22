import { Injectable, signal } from '@angular/core';

const SHOWN_MS = 5000;

export interface Toast {
  message: string;
  /** "Undo" and what it does. */
  action?: { label: string; run: () => void };
}

/**
 * A short message at the bottom of the screen: what did not go as shown, or what was just
 * done, with a way to undo it.
 */
@Injectable({ providedIn: 'root' })
export class Toasts {
  readonly current = signal<Toast | null>(null);
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** What a deferred change does once its toast is gone without "Undo". */
  private pending: (() => void) | null = null;

  show(message: string, action?: Toast['action']): void {
    this.flush();
    this.current.set({ message, action });
    this.timer = setTimeout(() => this.dismiss(), SHOWN_MS);
  }

  /**
   * A change shown at once but sent only when the toast goes away: `undo` puts the screen
   * back and nothing is sent. A later toast sends it at once.
   */
  showDeferred(message: string, label: string, commit: () => void, undo: () => void): void {
    this.show(message, {
      label,
      run: () => {
        this.pending = null;
        undo();
      },
    });
    this.pending = commit;
  }

  runAction(): void {
    const action = this.current()?.action;
    clearTimeout(this.timer);
    this.current.set(null);
    action?.run();
    this.flush();
  }

  dismiss(): void {
    clearTimeout(this.timer);
    this.current.set(null);
    this.flush();
  }

  private flush(): void {
    const pending = this.pending;
    this.pending = null;
    pending?.();
  }
}
