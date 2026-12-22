import { HttpErrorResponse, httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';

import { Api } from '../../core/api';
import { COLOR_SLOTS, slotColor } from '../../core/brand-colors';
import { BrandPick, brandOptions, fold, undoPick } from '../../core/brand-pick';
import { I18n, TranslatePipe } from '../../core/i18n';
import { BrandEntry, BrandChanges, Brands, ExerciseRef } from '../../core/models';
import { problemKey, problemOf } from '../../core/problem';
import { Toasts } from '../../core/toasts';
import { BrandPicker } from '../../ui/brand-picker';
import { BrandTag } from '../../ui/brand-tag';
import { Sheet } from '../../ui/sheet';
import { LongPress } from '../../ui/long-press';
import { Skeleton } from '../../ui/skeleton';
import { Swatch } from '../../ui/swatch';
import { ConnectPanel } from '../connect/connect';
import { usage, withBrandChanges, withPick } from './brands.model';

/** An exercise and the brand it has now. */
interface Held {
  exercise: ExerciseRef;
  brandId: string | null;
}

/**
 * The user's brands, as a short list: a tap opens one in a sheet (colour, spellings,
 * exercises). Changes show at once and are saved behind. Kept by this app only.
 */
@Component({
  selector: 'app-brands-page',
  imports: [TranslatePipe, ConnectPanel, BrandTag, BrandPicker, Sheet, Swatch, LongPress, Skeleton],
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
  /** The exercises whose brand is being picked, one or a selection. */
  protected readonly picking = signal<Held[] | null>(null);
  protected readonly pickingLabel = computed(() => {
    const held = this.picking() ?? [];
    return held.length === 1
      ? held[0].exercise.title
      : this.i18n.t('brands.selected', { n: held.length });
  });
  /** Selection mode, entered by a long press or the Select button. */
  protected readonly selecting = signal(false);
  protected readonly options = computed(() => {
    const data = this.brands.value();
    if (!data) return [];
    const colors = Object.fromEntries(
      data.brands.filter((b) => b.color !== null).map((b) => [b.id, b.color!]),
    );
    return brandOptions(data.known, colors, usage(data));
  });

  /** Exercises without a brand, ticked to get a brand together. */
  protected readonly ticked = signal<ReadonlySet<string>>(new Set());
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
    if (!ticked.size) this.selecting.set(false);
  }

  /** A long press starts a selection with the exercise held. */
  protected startSelecting(templateId: string): void {
    this.selecting.set(true);
    if (!this.ticked().has(templateId)) this.toggle(templateId);
  }

  protected stopSelecting(): void {
    this.selecting.set(false);
    this.ticked.set(new Set());
  }

  /** A tap on an exercise without a brand: picks its brand, or ticks it while selecting. */
  protected tap(exercise: ExerciseRef): void {
    if (this.selecting()) this.toggle(exercise.template_id);
    else this.pickFor(exercise, null);
  }

  protected pickForTicked(): void {
    const unbranded = this.brands.value()?.unbranded ?? [];
    const held = unbranded
      .filter((e) => this.ticked().has(e.template_id))
      .map((exercise) => ({ exercise, brandId: null }));
    if (held.length) this.picking.set(held);
  }

  /** From a suggestion: its exercises are found by their titles, no need to tick them. */
  protected createSuggested(name: string): void {
    this.save(this.api.createBrand(name));
  }

  /** Hidden at once; sent once the "Undo" toast is gone. */
  protected ignoreSuggested(name: string): void {
    const before = this.brands.value();
    if (!before) return;
    this.brands.set({ ...before, suggestions: before.suggestions.filter((s) => s.name !== name) });
    this.toasts.showDeferred(
      this.i18n.t('brands.ignored', { name }),
      this.i18n.t('toast.undo'),
      () => this.save(this.api.ignoreSuggestion(name)),
      () => this.brands.set(before),
    );
  }

  protected pickFor(exercise: ExerciseRef, brand: BrandEntry | null): void {
    this.picking.set([{ exercise, brandId: brand?.id ?? null }]);
  }

  /** Shown at once, saved behind, with a way back to how each exercise was. */
  protected pick(held: Held[], pick: BrandPick): void {
    this.picking.set(null);
    this.stopSelecting();
    this.apply(
      held.map((h) => h.exercise.template_id),
      pick,
    );
    const message =
      held.length === 1
        ? this.i18n.t('toast.brandChanged')
        : this.i18n.t('toast.brandsChanged', { n: held.length });
    this.toasts.show(message, {
      label: this.i18n.t('toast.undo'),
      run: () => {
        for (const h of held) {
          this.apply([h.exercise.template_id], undoPick(h.exercise.chosen, h.brandId));
        }
      },
    });
  }

  private apply(templateIds: string[], pick: BrandPick): void {
    this.brands.update(
      (data) => data && templateIds.reduce((next, id) => withPick(next, id, pick), data),
    );
    this.save(this.api.applyPicks(templateIds, pick));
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

  /** Hidden at once; deleted once the "Undo" toast is gone. */
  protected remove(brand: BrandEntry): void {
    const before = this.brands.value();
    if (!before) return;
    this.openId.set(null);
    this.brands.set({ ...before, brands: before.brands.filter((b) => b.id !== brand.id) });
    this.toasts.showDeferred(
      this.i18n.t('brands.deleted', { name: brand.name }),
      this.i18n.t('toast.undo'),
      () => this.save(this.api.deleteBrand(brand.id)),
      () => this.brands.set(before),
    );
  }

  private change(brand: BrandEntry, changes: BrandChanges): void {
    this.brands.update((data) => data && withBrandChanges(data, brand.id, changes));
    this.save(this.api.changeBrand(brand.id, changes));
  }

  /** Saves behind what is already shown, then reads the brands again. */
  private save(request: Observable<unknown>): void {
    this.saving.set(true);
    request.subscribe({
      next: () => {
        this.saving.set(false);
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
