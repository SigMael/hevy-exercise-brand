import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { RouterLink } from '@angular/router';

import { Api } from '../../core/api';
import { slotColor } from '../../core/brand-colors';
import { I18n, TranslatePipe } from '../../core/i18n';
import { Duplicates } from '../../core/models';
import { problemKey, problemOf } from '../../core/problem';
import { ConnectPanel } from '../connect/connect';
import { BrandTag } from '../../ui/brand-tag';
import { GroupCard } from './group-card';

/** The user's exercises duplicated per machine brand, read from Hevy on each visit. */
@Component({
  selector: 'app-duplicates-page',
  imports: [TranslatePipe, RouterLink, ConnectPanel, GroupCard, BrandTag],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './duplicates-page.html',
  styleUrl: './duplicates-page.css',
})
export class DuplicatesPage {
  private readonly api = inject(Api);
  private readonly i18n = inject(I18n);

  protected readonly duplicates = httpResource<Duplicates>(() => this.api.duplicatesUrl);
  protected readonly problem = computed(() => {
    const error = this.duplicates.error();
    return error ? problemOf(error) : null;
  });
  protected readonly forgetFailed = signal(false);

  protected readonly problemKey = problemKey;
  protected readonly slotColor = slotColor;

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
