import { httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { Api } from '../../core/api';
import { MachineStyle, machineStyles } from '../../core/brand-colors';
import { I18n, TranslatePipe } from '../../core/i18n';
import {
  GroupHistory,
  Machine,
  Session,
  SetLine,
  SetupField,
  Side,
  TopSet,
} from '../../core/models';
import { problemKey, problemOf } from '../../core/problem';
import { Toasts } from '../../core/toasts';
import { Segmented } from '../../ui/segmented';
import { Sheet } from '../../ui/sheet';
import { Skeleton } from '../../ui/skeleton';
import { Swatch } from '../../ui/swatch';
import { ConnectPanel } from '../connect/connect';
import {
  ALL_MACHINES,
  Mode,
  defaultMachine,
  hasUnilateral,
  inMode,
  previousOn,
  sessionsOn,
  setMarkers,
  sideBalance,
} from './exercise-page.model';
import { LoadChart } from './load-chart';
import { LoggingPreview } from './logging-preview';
import { MachinePicker } from './machine-picker';
import { machineLabel } from './machine-label';
import { SetupEditor } from './setup-editor';
import { SidesEditor } from './sides-editor';

/**
 * One exercise as it could be in Hevy: a single exercise per movement, the machine picked on
 * it, with its setup. Sets done on one side are tracked apart from those on both sides.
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
    Segmented,
    Sheet,
    SetupEditor,
    SidesEditor,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './history-page.html',
  styleUrl: './history-page.css',
})
export class HistoryPage {
  private readonly api = inject(Api);
  private readonly i18n = inject(I18n);
  private readonly toasts = inject(Toasts);

  /** From the route: `/groups/:key`. */
  readonly key = input.required<string>();

  protected readonly history = httpResource<GroupHistory>(() => this.api.historyUrl(this.key()));
  protected readonly problem = computed(() => {
    const error = this.history.error();
    return error ? problemOf(error) : null;
  });

  /** Starts on both sides, or on one side if that is all this movement has. */
  protected readonly mode = linkedSignal<Mode>(() => {
    const history = this.history.value();
    if (!history || !hasUnilateral(history)) return 'bilateral';
    return inMode(history, 'bilateral').sessions.length ? 'bilateral' : 'unilateral';
  });
  protected readonly modes = computed(() => [
    { value: 'bilateral', label: this.i18n.t('mode.bilateral') },
    { value: 'unilateral', label: this.i18n.t('mode.unilateral') },
  ]);
  /** The history as if only the sets of the mode chosen had been logged. */
  protected readonly view = computed(() => {
    const history = this.history.value();
    return history ? inMode(history, this.mode()) : null;
  });

  /** Starts on the machine used last, each time another exercise is loaded. */
  protected readonly selected = linkedSignal(() =>
    this.history.hasValue() ? defaultMachine(this.history.value()) : ALL_MACHINES,
  );
  protected readonly machine = computed(
    () => this.view()?.machines.find((m) => m.template_id === this.selected()) ?? null,
  );
  protected readonly sessions = computed(() => {
    const view = this.view();
    return view ? sessionsOn(view, this.selected()) : [];
  });
  protected readonly previous = computed(() => {
    const view = this.view();
    return view ? previousOn(view, this.selected()) : null;
  });
  protected readonly balance = computed(() =>
    this.mode() === 'unilateral' ? sideBalance([...this.sessions()].reverse()) : null,
  );
  protected readonly setup = computed(() => this.history.value()?.setups[this.selected()] ?? []);

  /** Each machine in its brand's colour, the user's. */
  protected readonly styles = computed(() =>
    this.history.hasValue()
      ? machineStyles(this.history.value().machines, this.history.value().colors)
      : new Map<string, MachineStyle>(),
  );

  protected readonly editingSetup = signal(false);
  /** The session whose sets are being marked, as logged (all its sets). */
  protected readonly marking = signal<Session | null>(null);

  protected readonly problemKey = problemKey;
  protected readonly markers = setMarkers;

  protected label(machine: Machine): string {
    return machineLabel(machine, this.i18n);
  }

  protected machineOf(templateId: string): Machine | undefined {
    return this.history.value()?.machines.find((m) => m.template_id === templateId);
  }

  /** Opens the marking of a session with all its sets, whatever the mode shown. */
  protected mark(session: Session): void {
    const logged = this.history
      .value()
      ?.sessions.find(
        (s) => s.workout_id === session.workout_id && s.template_id === session.template_id,
      );
    this.marking.set(logged ?? null);
  }

  /** Shown at once, saved behind. */
  protected saveSides(session: Session, sides: Side[]): void {
    this.marking.set(null);
    const same = (s: Session) =>
      s.workout_id === session.workout_id && s.template_id === session.template_id;
    this.history.update(
      (history) =>
        history && {
          ...history,
          sessions: history.sessions.map((s) =>
            same(s)
              ? { ...s, sets: s.sets.map((set, i) => ({ ...set, side: sides[i] ?? 'both' })) }
              : s,
          ),
        },
    );
    this.api.markSides(session.workout_id, session.template_id, sides).subscribe({
      error: () => this.notSaved(),
    });
  }

  protected saveSetup(fields: SetupField[]): void {
    this.editingSetup.set(false);
    const templateId = this.selected();
    this.history.update((history) => {
      if (!history) return history;
      const setups = { ...history.setups };
      if (fields.length) setups[templateId] = fields;
      else delete setups[templateId];
      return { ...history, setups };
    });
    this.api.setSetup(templateId, fields).subscribe({ error: () => this.notSaved() });
  }

  private notSaved(): void {
    this.toasts.show(this.i18n.t('toast.notSaved'));
    this.history.reload();
  }

  /** "L", "R", "1×" after a set done on one side. */
  protected sideMark(set: SetLine): string {
    return set.side === 'both' ? '' : this.i18n.t(`sides.short.${set.side}`);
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
