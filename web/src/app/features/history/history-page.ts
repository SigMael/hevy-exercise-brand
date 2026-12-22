import { httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { Api } from '../../core/api';
import { MachineStyle, machineStyles } from '../../core/brand-colors';
import { I18n, TranslatePipe } from '../../core/i18n';
import { GroupHistory, Machine, SetLine, TopSet } from '../../core/models';
import { problemKey, problemOf } from '../../core/problem';
import { ConnectPanel } from '../connect/connect';
import {
  ALL_MACHINES,
  defaultMachine,
  previousOn,
  sessionsOn,
  setMarkers,
} from './exercise-page.model';
import { LoadChart } from './load-chart';
import { LoggingPreview } from './logging-preview';
import { MachinePicker } from './machine-picker';
import { machineLabel } from './machine-label';
import { Skeleton } from '../../ui/skeleton';
import { Swatch } from '../../ui/swatch';

/**
 * One exercise as it could be in Hevy: a single exercise per movement, the machine picked on
 * it. Its history, records and "previous" values follow the machine chosen.
 */
@Component({
  selector: 'app-history-page',
  imports: [
    TranslatePipe,
    RouterLink,
    ConnectPanel,
    LoadChart,
    MachinePicker,
    LoggingPreview,
    Swatch,
    Skeleton,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './history-page.html',
  styleUrl: './history-page.css',
})
export class HistoryPage {
  private readonly api = inject(Api);
  private readonly i18n = inject(I18n);

  /** From the route: `/groups/:key`. */
  readonly key = input.required<string>();

  protected readonly history = httpResource<GroupHistory>(() => this.api.historyUrl(this.key()));
  protected readonly problem = computed(() => {
    const error = this.history.error();
    return error ? problemOf(error) : null;
  });

  /** Starts on the machine used last, each time another exercise is loaded. */
  protected readonly selected = linkedSignal(() =>
    this.history.hasValue() ? defaultMachine(this.history.value()) : ALL_MACHINES,
  );
  protected readonly machine = computed(() =>
    this.history.hasValue()
      ? (this.history.value().machines.find((m) => m.template_id === this.selected()) ?? null)
      : null,
  );
  protected readonly sessions = computed(() =>
    this.history.hasValue() ? sessionsOn(this.history.value(), this.selected()) : [],
  );
  protected readonly previous = computed(() =>
    this.history.hasValue() ? previousOn(this.history.value(), this.selected()) : null,
  );

  /** Each machine in its brand's colour, the user's. */
  protected readonly styles = computed(() =>
    this.history.hasValue()
      ? machineStyles(this.history.value().machines, this.history.value().colors)
      : new Map<string, MachineStyle>(),
  );

  protected readonly problemKey = problemKey;
  protected readonly markers = setMarkers;

  protected label(machine: Machine): string {
    return machineLabel(machine, this.i18n);
  }

  protected machineOf(templateId: string): Machine | undefined {
    return this.history.value()?.machines.find((m) => m.template_id === templateId);
  }

  protected topSet(set: TopSet | SetLine | null | undefined): string {
    if (!set) return '–';
    return set.weight_kg === null
      ? this.i18n.t('history.reps', { reps: set.reps ?? 0 })
      : this.i18n.t('history.topSet', { kg: this.i18n.number(set.weight_kg), reps: set.reps ?? 0 });
  }

  protected day(time: string | undefined): string {
    return time
      ? new Date(time).toLocaleDateString(this.i18n.lang(), {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      : '–';
  }
}
