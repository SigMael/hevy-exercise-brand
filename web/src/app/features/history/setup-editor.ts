import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';

import { I18n, TranslatePipe } from '../../core/i18n';
import { SetupField } from '../../core/models';
import { inject } from '@angular/core';

/** Labels one tap away; any other can be typed. */
const COMMON = ['seat', 'backRest', 'pad', 'grip', 'stop', 'pulley'] as const;

/** Edits how a machine is set up: a few label and value lines. */
@Component({
  selector: 'app-setup-editor',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2>{{ 'setup.title' | t }}</h2>
    <p class="note">{{ machine() }}</p>
    <ul>
      @for (field of fields(); track $index; let i = $index) {
        <li>
          <input
            type="text"
            maxlength="30"
            [value]="field.label"
            [attr.aria-label]="'setup.label' | t"
            [placeholder]="'setup.label' | t"
            (input)="edit(i, 'label', $any($event.target).value)"
          />
          <input
            type="text"
            maxlength="30"
            class="value"
            enterkeyhint="done"
            [value]="field.value"
            [attr.aria-label]="'setup.valueOf' | t: { label: field.label }"
            [placeholder]="'setup.value' | t"
            (input)="edit(i, 'value', $any($event.target).value)"
          />
          <button
            type="button"
            class="remove"
            [attr.aria-label]="'setup.remove' | t: { label: field.label }"
            (click)="remove(i)"
          >
            ×
          </button>
        </li>
      }
    </ul>
    @if (fields().length < 10) {
      <div class="add">
        @for (label of unused(); track label) {
          <button type="button" class="chip" (click)="add(label)">+ {{ label }}</button>
        }
        <button type="button" class="chip" (click)="add('')">+ {{ 'setup.other' | t }}</button>
      </div>
    }
    <button type="button" class="primary save" (click)="save()">{{ 'setup.save' | t }}</button>
  `,
  styles: `
    h2 {
      margin: 0;
    }
    ul {
      display: grid;
      gap: 8px;
      margin: 12px 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: grid;
      grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr) 44px;
      gap: 8px;
    }
    input {
      box-sizing: border-box;
      min-width: 0;
      min-height: 44px;
      padding: 8px 12px;
      border: 1px solid var(--border);
      border-radius: 10px;
      background: var(--surface-2);
      color: var(--text-primary);
      font: inherit;
      font-size: 16px;
    }
    .value {
      font-weight: 600;
    }
    .remove {
      padding: 0;
      border: 0;
      background: none;
      color: var(--text-secondary);
      font-size: 22px;
    }
    .add {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .chip {
      border-radius: 999px;
    }
    .save {
      width: 100%;
      margin-top: 16px;
    }
  `,
})
export class SetupEditor {
  private readonly i18n = inject(I18n);

  readonly machine = input.required<string>();
  readonly initial = input.required<SetupField[]>();
  readonly saved = output<SetupField[]>();

  /** A copy of `initial` the first time it is read, then the user's edits. */
  private readonly edited = signal<SetupField[] | null>(null);
  protected readonly fields = computed(() => this.edited() ?? this.starting());
  private readonly starting = computed(() =>
    this.initial().length
      ? this.initial().map((f) => ({ ...f }))
      : [{ label: this.i18n.t('setup.common.seat'), value: '' }],
  );
  protected readonly unused = computed(() => {
    const taken = new Set(this.fields().map((f) => f.label.toLowerCase()));
    return COMMON.map((key) => this.i18n.t(`setup.common.${key}`)).filter(
      (label) => !taken.has(label.toLowerCase()),
    );
  });

  protected edit(index: number, key: keyof SetupField, text: string): void {
    this.edited.set(this.fields().map((f, i) => (i === index ? { ...f, [key]: text } : f)));
  }

  protected add(label: string): void {
    this.edited.set([...this.fields(), { label, value: '' }]);
  }

  protected remove(index: number): void {
    this.edited.set(this.fields().filter((_, i) => i !== index));
  }

  protected save(): void {
    const fields = this.fields()
      .map((f) => ({ label: f.label.trim(), value: f.value.trim() }))
      .filter((f) => f.label && f.value);
    this.saved.emit(fields);
  }
}
