import { Injectable, signal } from '@angular/core';

const SHOWN_MS = 4000;

/** A short message at the bottom of the screen: what did not go as shown. */
@Injectable({ providedIn: 'root' })
export class Toasts {
  readonly message = signal<string | null>(null);
  private timer: ReturnType<typeof setTimeout> | undefined;

  show(message: string): void {
    clearTimeout(this.timer);
    this.message.set(message);
    this.timer = setTimeout(() => this.message.set(null), SHOWN_MS);
  }
}
