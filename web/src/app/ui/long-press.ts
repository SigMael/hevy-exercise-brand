import { Directive, ElementRef, inject, output } from '@angular/core';

const HOLD_MS = 500;
/** A finger that moves further is scrolling, not holding. */
const SLOP_PX = 10;

/**
 * `(longPress)`: a finger held still on the element. The click that ends the press is
 * swallowed, so the element does not also act on a tap.
 */
@Directive({
  selector: '[appLongPress]',
  host: {
    '(pointerdown)': 'start($event)',
    '(pointermove)': 'move($event)',
    '(pointerup)': 'cancel()',
    '(pointercancel)': 'cancel()',
    '(pointerleave)': 'cancel()',
    '(contextmenu)': 'preventMenu($event)',
    '(click)': 'swallow($event)',
  },
})
export class LongPress {
  readonly longPress = output<void>();

  private readonly element = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private origin = { x: 0, y: 0 };
  private fired = false;

  protected start(event: PointerEvent): void {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    this.fired = false;
    this.origin = { x: event.clientX, y: event.clientY };
    this.timer = setTimeout(() => {
      this.fired = true;
      this.element.ownerDocument.defaultView?.navigator.vibrate?.(15);
      this.longPress.emit();
    }, HOLD_MS);
  }

  protected move(event: PointerEvent): void {
    const far =
      Math.abs(event.clientX - this.origin.x) > SLOP_PX ||
      Math.abs(event.clientY - this.origin.y) > SLOP_PX;
    if (far) this.cancel();
  }

  protected cancel(): void {
    clearTimeout(this.timer);
  }

  /** A long press on a touch screen would otherwise open the browser's menu. */
  protected preventMenu(event: Event): void {
    if (this.fired) event.preventDefault();
  }

  protected swallow(event: Event): void {
    if (!this.fired) return;
    this.fired = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }
}
