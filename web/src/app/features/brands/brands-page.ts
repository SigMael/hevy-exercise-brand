import { HttpErrorResponse, httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';

import { Api } from '../../core/api';
import { COLOR_SLOTS, slotColor } from '../../core/brand-colors';
import { BrandPick, brandOptions, fold } from '../../core/brand-pick';
import { I18n, TranslatePipe } from '../../core/i18n';
import { BrandEntry, BrandChanges, Brands, ExerciseRef } from '../../core/models';
import { problemKey, problemOf } from '../../core/problem';
import { Toasts } from '../../core/toasts';
import { BrandPicker } from '../../ui/brand-picker';
import { BrandTag } from '../../ui/brand-tag';
import { Sheet } from '../../ui/sheet';
import { Swatch } from '../../ui/swatch';
import { ConnectPanel } from '../connect/connect';
import { usage, withBrandChanges, withPick } from './brands.model';

/** An exercise whose brand is being picked, and the brand it has now. */
interface Picking {
  exercise: ExerciseRef;
  brandId: string | null;
}

/**
 * The user's brands, as a short list: a tap opens one in a sheet (colour, spellings,
 * exercises). Changes show at once and are saved behind. Kept by this app only.
 */
@Component({
  selector: 'app-brands-page',
  imports: [TranslatePipe, ConnectPanel, BrandTag, BrandPicker, Sheet, Swatch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './brands-page.html',
  styleUrl: './brands-page.css',
})
export class BrandsPage {
  private readonly api = inject(Api);
  private readonly i18n = inject(I18n);
  private readonly toasts = inject(Toasts);

  protected readonly brands = httpResource<Brands>(() => this.api.brandsUrl);
  protected readonly problem = computed(() => {
    const error = this.brands.error();
    return error ? problemOf(error) : null;
  });

  /** The brand open in its sheet, by id. */
  protected readonly openId = signal<string | null>(null);
  protected readonly open = computed(
    () => this.brands.value()?.brands.find((b) => b.id === this.openId()) ?? null,
  );
  protected readonly picking = signal<Picking | null>(null);
  protected readonly options = computed(() => {
    const data = this.brands.value();
    if (!data) return [];
    const colors = Object.fromEntries(
      data.brands.filter((b) => b.color !== null).map((b) => [b.id, b.color!]),
    );
    return brandOptions(data.known, colors, usage(data));
  });

  /** Exercises without a brand, ticked to receive a new brand together. */
  protected readonly ticked = signal<ReadonlySet<string>>(new Set());
  protected readonly newName = signal('');
  protected readonly filter = signal('');
  protected readonly unbranded = computed(() => {
    const filter = fold(this.filter().trim());
    const all = this.brands.value()?.unbranded ?? [];
    return filter ? all.filter((e) => fold(e.title).includes(filter)) : all;
  });
  protected readonly saving = signal(false);

  protected readonly slots = Array.from({ length: COLOR_SLOTS }, (_, slot) => slot);
  protected readonly slotColor = slotColor;
  protected readonly problemKey = problemKey;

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

  protected pickFor(exercise: ExerciseRef, brand: BrandEntry | null): void {
    this.picking.set({ exercise, brandId: brand?.id ?? null });
  }

  protected pick(templateId: string, pick: BrandPick): void {
    this.picking.set(null);
    this.brands.update((data) => data && withPick(data, templateId, pick));
    this.save(this.api.applyPick(templateId, pick));
  }

  protected recolor(brand: BrandEntry, color: number): void {
    if (brand.color !== color) this.change(brand, { color });
  }

  protected saveAliases(brand: BrandEntry, text: string): void {
    const aliases = text
      .split(',')
      .map((alias) => alias.trim())
      .filter(Boolean);
    if (aliases.join(',') !== brand.aliases.join(',')) this.change(brand, { aliases });
  }

  protected remove(brand: BrandEntry): void {
    if (!confirm(this.i18n.t('brands.deleteConfirm', { name: brand.name }))) return;
    this.openId.set(null);
    this.save(this.api.deleteBrand(brand.id));
  }

  private change(brand: BrandEntry, changes: BrandChanges): void {
    this.brands.update((data) => data && withBrandChanges(data, brand.id, changes));
    this.save(this.api.changeBrand(brand.id, changes));
  }

  /** Saves behind what is already shown, then reads the brands again. */
  private save(request: Observable<unknown>, done?: () => void): void {
    this.saving.set(true);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        done?.();
        this.brands.reload();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.toasts.show(this.describe(error));
        this.brands.reload();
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
    return this.i18n.t('toast.notSaved');
  }
}
