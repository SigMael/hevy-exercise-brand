import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin } from 'rxjs';

import { BrandPick } from './brand-pick';
import { BrandChanges, SetupField, Side } from './models';

/** Writes to the brand-api. Reads go through `httpResource` in the pages. */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

  readonly duplicatesUrl = 'api/duplicates';
  readonly brandsUrl = 'api/brands';

  historyUrl(groupKey: string): string {
    return `api/groups/${encodeURIComponent(groupKey)}/history`;
  }

  /** A new brand, given to `templateIds` whatever their titles say. Answers its id. */
  createBrand(name: string, templateIds: string[] = []): Observable<{ id: string }> {
    return this.http.post<{ id: string }>('api/brands', { name, template_ids: templateIds });
  }

  changeBrand(id: string, changes: BrandChanges): Observable<void> {
    return this.http.patch<void>(`api/brands/${encodeURIComponent(id)}`, changes);
  }

  deleteBrand(id: string): Observable<void> {
    return this.http.delete<void>(`api/brands/${encodeURIComponent(id)}`);
  }

  /** The brand of one exercise; `null` for none, whatever its title says. */
  chooseBrand(templateId: string, brandId: string | null): Observable<void> {
    return this.http.put<void>(this.exerciseBrandUrl(templateId), { brand_id: brandId });
  }

  /** Lets the title tell the brand again. */
  forgetBrandChoice(templateId: string): Observable<void> {
    return this.http.delete<void>(this.exerciseBrandUrl(templateId));
  }

  /** Saves what the user picked for an exercise's brand. */
  applyPick(templateId: string, pick: BrandPick): Observable<unknown> {
    switch (pick.kind) {
      case 'title':
        return this.forgetBrandChoice(templateId);
      case 'none':
        return this.chooseBrand(templateId, null);
      case 'brand':
        return this.chooseBrand(templateId, pick.id);
      case 'new':
        return this.createBrand(pick.name, [templateId]);
    }
  }

  /** The same pick for several exercises: one new brand for all, or one save each. */
  applyPicks(templateIds: string[], pick: BrandPick): Observable<unknown> {
    return pick.kind === 'new'
      ? this.createBrand(pick.name, templateIds)
      : forkJoin(templateIds.map((id) => this.applyPick(id, pick)));
  }

  /** How each set of one session was done, in the order logged. */
  markSides(workoutId: string, templateId: string, sides: Side[]): Observable<void> {
    const url = `api/sessions/${encodeURIComponent(workoutId)}/${encodeURIComponent(templateId)}/sides`;
    return this.http.put<void>(url, { sides });
  }

  /** How a machine is set up; no field forgets it. */
  setSetup(templateId: string, fields: SetupField[]): Observable<void> {
    return this.http.put<void>(`api/exercises/${encodeURIComponent(templateId)}/setup`, { fields });
  }

  /** Stops suggesting `name` as a brand. */
  ignoreSuggestion(name: string): Observable<void> {
    return this.http.post<void>('api/suggestions/ignored', { name });
  }

  private exerciseBrandUrl(templateId: string): string {
    return `api/exercises/${encodeURIComponent(templateId)}/brand`;
  }

  forgetMe(): Observable<void> {
    return this.http.delete<void>('api/me');
  }

  logout(): Observable<void> {
    return this.http.post<void>('auth/logout', null);
  }
}
