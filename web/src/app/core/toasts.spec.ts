import { TestBed } from '@angular/core/testing';

import { Toasts } from './toasts';

describe('Toasts', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('sends a deferred change once the toast is gone', () => {
    const toasts = TestBed.inject(Toasts);
    const commit = vi.fn();
    toasts.showDeferred('Deleted', 'Undo', commit, vi.fn());

    expect(commit).not.toHaveBeenCalled();
    vi.advanceTimersByTime(5000);
    expect(commit).toHaveBeenCalledTimes(1);
  });

  it('sends nothing when undone', () => {
    const toasts = TestBed.inject(Toasts);
    const [commit, undo] = [vi.fn(), vi.fn()];
    toasts.showDeferred('Deleted', 'Undo', commit, undo);

    toasts.runAction();
    vi.advanceTimersByTime(5000);

    expect(undo).toHaveBeenCalledTimes(1);
    expect(commit).not.toHaveBeenCalled();
  });

  it('sends a deferred change at once when another toast comes', () => {
    const toasts = TestBed.inject(Toasts);
    const commit = vi.fn();
    toasts.showDeferred('Deleted', 'Undo', commit, vi.fn());

    toasts.show('Saved');

    expect(commit).toHaveBeenCalledTimes(1);
  });
});
