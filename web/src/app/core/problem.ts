import { HttpErrorResponse } from '@angular/common/http';

import type { TranslationKey } from './i18n';

/** Why the API could not answer, as far as the user is concerned. */
export type Problem =
  /** No session, or Hevy no longer lets the app in: connect (again). */
  | 'notConnected'
  /** The page asked for something that does not exist (any more). */
  | 'notFound'
  | 'offline'
  | 'hevyBusy'
  | 'hevyDown'
  | 'ours';

export function problemOf(error: unknown): Problem {
  if (!(error instanceof HttpErrorResponse)) return 'ours';
  switch (error.status) {
    case 0:
      return 'offline';
    case 401:
      return 'notConnected';
    case 404:
      return 'notFound';
  }
  switch (error.error?.error) {
    case 'hevy_rate_limited':
      return 'hevyBusy';
    case 'hevy_unavailable':
      return 'hevyDown';
    default:
      return 'ours';
  }
}

export function problemKey(problem: Exclude<Problem, 'notConnected'>): TranslationKey {
  return `problem.${problem}`;
}
