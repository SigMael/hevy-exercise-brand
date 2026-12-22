import { HttpErrorResponse, httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';

import { Api } from '../../core/api';
import { COLOR_SLOTS, slotColor } from '../../core/brand-colors';
import { I18n, TranslatePipe } from '../../core/i18n';
import { BrandEntry, Brands, ExerciseRef } from '../../core/models';
import { problemKey, problemOf } from '../../core/problem';
import { BrandSelect } from '../../ui/brand-select';
import { BrandTag } from '../../ui/brand-tag';
import { ConnectPanel } from '../connect/connect';

/** Titles shown with a suggestion before "and N more". */
const SAMPLE_TITLES = 3;

/** Lower case, without accents: what a filter compares. */
function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

/**
 * The user's brands: the colour each keeps everywhere, the spellings that find it in titles,
 * its exercises, and the brands to create. Kept by this app only, never written to Hevy.
 */
@Component({
  selector: 'app-brands-page',
  imports: [TranslatePipe, RouterLink, ConnectPanel, BrandTag, BrandSelect],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './brands-page.html',
  styleUrl: './brands-page.css',
})
export class BrandsPage {
  private readonly api = inject(Api);
  private readonly i18n = inject(I18n);

  protected readonly brands = httpResource<Brands>(() => this.api.brandsUrl);
  protected readonly problem = computed(() => {
    const error = this.brands.error();
    return error ? problemOf(error) : null;
  });

  /** Exercises without a brand, ticked to receive the brand being created. */
  protected readonly ticked = signal<ReadonlySet<string>>(new Set());
  protected readonly newName = signal('');
  protected readonly filter = signal('');
  protected readonly unbranded = computed(() => {
    const filter = fold(this.filter().trim());
    const all = this.brands.value()?.unbranded ?? [];
    return filter ? all.filter((e) => fold(e.title).includes(filter)) : all;
  });
  protected readonly saving = signal(false);
  /** What the last change ran into, already translated. */
  protected readonly failure = signal<string | null>(null);

  protected readonly slots = Array.from({ length: COLOR_SLOTS }, (_, slot) => slot);
  protected readonly slotColor = slotColor;
  protected readonly problemKey = problemKey;

  protected sample(exercises: ExerciseRef[]): string {
    const titles = exercises.slice(0, SAMPLE_TITLES).map((e) => e.title);
    const more = exercises.length - titles.length;
    return more > 0
      ? this.i18n.t('brands.andMore', { titles: titles.join(', '), n: more })
      : titles.join(', ');
  }

  protected chosen(exercise: ExerciseRef, brand: BrandEntry | null): string | null | undefined {
    if (!exercise.chosen) return undefined;
    return brand?.id ?? null;
  }

  protected toggle(templateId: string): void {
    const ticked = new Set(this.ticked());
    if (!ticked.delete(templateId)) ticked.add(templateId);
    this.ticked.set(ticked);
  }

  /** From a suggestion: its exercises are found by their titles, no need to tick them. */
  protected createSuggested(name: string): void {
    this.save(this.api.createBrand(name));
  }

  protected createWithTicked(event: Event): void {
    event.preventDefault();
    const name = this.newName().trim();
    if (!name) return;
    this.save(this.api.createBrand(name, [...this.ticked()]), () => {
      this.newName.set('');
      this.ticked.set(new Set());
    });
  }

  protected recolor(brand: BrandEntry, color: number): void {
    if (brand.color === color) return;
    this.save(this.api.changeBrand(brand.id, { color }));
  }

  protected saveAliases(brand: BrandEntry, text: string): void {
    const aliases = text
      .split(',')
      .map((alias) => alias.trim())
      .filter(Boolean);
    if (aliases.join(',') === brand.aliases.join(',')) return;
    this.save(this.api.changeBrand(brand.id, { aliases }));
  }

  protected remove(brand: BrandEntry): void {
    if (!confirm(this.i18n.t('brands.deleteConfirm', { name: brand.name }))) return;
    this.save(this.api.deleteBrand(brand.id));
  }

  private save(request: Observable<unknown>, done?: () => void): void {
    this.saving.set(true);
    this.failure.set(null);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        done?.();
        this.brands.reload();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.failure.set(this.describe(error));
      },
    });
  }

  private describe(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.error?.error === 'already_known') {
        const id = error.error.brand_id as string;
        const name = this.brands.value()?.known.find((b) => b.id === id)?.name ?? id;
        return this.i18n.t('brands.alreadyKnown', { name });
      }
      if (error.status === 400) return this.i18n.t('brands.invalid');
    }
    const problem = problemOf(error);
    return this.i18n.t(problem === 'notConnected' ? 'problem.ours' : problemKey(problem));
  }
}
