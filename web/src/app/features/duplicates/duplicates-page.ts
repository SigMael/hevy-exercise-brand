import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { Api } from '../../core/api';
import { slotColor } from '../../core/brand-colors';
import { BrandPick, brandOptions, undoPick } from '../../core/brand-pick';
import { I18n, TranslatePipe } from '../../core/i18n';
import { Duplicates, Variant } from '../../core/models';
import { problemKey, problemOf } from '../../core/problem';
import { ConnectPanel } from '../connect/connect';
import { Toasts } from '../../core/toasts';
import { BrandPicker } from '../../ui/brand-picker';
import { BrandTag } from '../../ui/brand-tag';
import { Skeleton } from '../../ui/skeleton';
import { Sheet } from '../../ui/sheet';
import { usage, withPick } from './duplicates.model';
import { GroupCard } from './group-card';

/** The user's exercises duplicated per machine brand, read from Hevy on each visit. */
@Component({
  selector: 'app-duplicates-page',
  imports: [TranslatePipe, ConnectPanel, GroupCard, BrandTag, Sheet, BrandPicker, Skeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './duplicates-page.html',
  styleUrl: './duplicates-page.css',
})
export class DuplicatesPage {
  private readonly api = inject(Api);
  private readonly i18n = inject(I18n);
  private readonly toasts = inject(Toasts);

  protected readonly duplicates = httpResource<Duplicates>(() => this.api.duplicatesUrl);
  protected readonly problem = computed(() => {
    const error = this.duplicates.error();
    return error ? problemOf(error) : null;
  });
  protected readonly forgetFailed = signal(false);
  /** The copy whose brand is being picked. */
  protected readonly editing = signal<Variant | null>(null);
  protected readonly options = computed(() => {
    const data = this.duplicates.value();
    return data ? brandOptions(data.known, data.colors, usage(data)) : [];
  });

  protected readonly problemKey = problemKey;
  protected readonly slotColor = slotColor;

  /** Shown at once, saved behind, with a way back to how the copy was. */
  protected pick(variant: Variant, pick: BrandPick): void {
    this.apply(variant.template_id, pick);
    const back = undoPick(variant.chosen, variant.brand?.brand_id ?? null);
    this.toasts.show(this.i18n.t('toast.brandChanged'), {
      label: this.i18n.t('toast.undo'),
      run: () => this.apply(variant.template_id, back),
    });
  }

  /** The movements are read again once saved, to regroup them. */
  private apply(templateId: string, pick: BrandPick): void {
    this.editing.set(null);
    this.duplicates.update((data) => data && withPick(data, templateId, pick));
    this.api.applyPick(templateId, pick).subscribe({
      next: () => this.duplicates.reload(),
      error: () => {
        this.toasts.show(this.i18n.t('toast.notSaved'));
        this.duplicates.reload();
      },
    });
  }

  protected forgetMe(): void {
    if (!confirm(this.i18n.t('settings.forgetConfirm'))) return;
    this.forgetFailed.set(false);
    this.api.forgetMe().subscribe({
      next: () => this.duplicates.reload(),
      error: () => this.forgetFailed.set(true),
    });
  }

  protected logout(): void {
    this.api.logout().subscribe(() => this.duplicates.reload());
  }
}
