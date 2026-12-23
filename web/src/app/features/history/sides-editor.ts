import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

import { I18n, TranslatePipe } from '../../core/i18n';
import { Session, Side } from '../../core/models';
import { Segmented } from '../../ui/segmented';
import { setMarkers } from './exercise-page.model';

/** Marks each set of a session: both sides, one side at a time, left or right. */
@Component({
  selector: 'app-sides-editor',
  imports: [TranslatePipe, Segmented],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2>{{ 'sides.title' | t }}</h2>
    <p class="note">{{ when() }}</p>
    <div class="quick">
      <button type="button" class="chip" (click)="all('each')">{{ 'sides.allEach' | t }}</button>
      <button type="button" class="chip" (click)="alternate()">{{ 'sides.alternate' | t }}</button>
      <button type="button" class="chip" (click)="all('both')">{{ 'sides.allBoth' | t }}</button>
    </div>
    <ul>
      @for (set of session().sets; track $index; let i = $index) {
        <li>
          <span class="set">
            <strong>{{ markers()[i] }}</strong>
            {{ setText(set.weight_kg, set.reps) }}
          </span>
          <app-segmented
            [segments]="segments()"
            [label]="'sides.setLabel' | t: { n: markers()[i] }"
            [value]="sides()[i]"
            (valueChange)="mark(i, $any($event))"
          />
        </li>
      }
    </ul>
    <button type="button" class="primary save" (click)="saved.emit(sides())">
      {{ 'setup.save' | t }}
    </button>
  `,
  styles: `
    h2 {
      margin: 0;
    }
    .quick {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 8px 0 12px;
    }
    .chip {
      border-radius: 999px;
    }
    ul {
      display: grid;
      gap: 12px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .set {
      display: block;
      margin-bottom: 4px;
      font-size: 14px;
    }
    .set strong {
      display: inline-block;
      width: 24px;
    }
    .save {
      width: 100%;
      margin-top: 16px;
    }
  `,
})
export class SidesEditor {
  private readonly i18n = inject(I18n);

  readonly session = input.required<Session>();
  readonly when = input.required<string>();
  readonly saved = output<Side[]>();

  private readonly edited = signal<Side[] | null>(null);
  protected readonly sides = computed(
    () => this.edited() ?? this.session().sets.map((set) => set.side),
  );
  protected readonly markers = computed(() => setMarkers(this.session().sets));
  protected readonly segments = computed(() =>
    (['both', 'each', 'left', 'right'] as const).map((side) => ({
      value: side,
      label: this.i18n.t(`sides.${side}`),
    })),
  );

  protected mark(index: number, side: Side): void {
    this.edited.set(this.sides().map((s, i) => (i === index ? side : s)));
  }

  protected all(side: Side): void {
    this.edited.set(this.session().sets.map(() => side));
  }

  /** Working sets left, right, left...: one set logged per side. Warm-ups stay on both. */
  protected alternate(): void {
    let n = 0;
    this.edited.set(
      this.session().sets.map((set) =>
        set.set_type === 'warmup' ? 'both' : n++ % 2 === 0 ? 'left' : 'right',
      ),
    );
  }

  protected setText(kg: number | null, reps: number | null): string {
    return kg === null
      ? this.i18n.t('history.reps', { reps: reps ?? 0 })
      : this.i18n.t('history.topSet', { kg: this.i18n.number(kg), reps: reps ?? 0 });
  }
}
