import { Component, computed, input, linkedSignal, output } from '@angular/core';

type Part = 'hour' | 'minute' | 'second';
type Period = 'AM' | 'PM';
const pad = (n: number) => String(n).padStart(2, '0');

/** Typeable time box that shows 12h or 24h, but always reads and emits 24h "HH:mm:ss". */
@Component({
  selector: 'app-time-field',
  template: `
    <div class="row" role="group" [attr.aria-label]="label()">
      @for (field of fields; track field.part) {
        @if (!$first) {
          <b aria-hidden="true">:</b>
        }
        <input
          #box
          type="text"
          inputmode="numeric"
          maxlength="2"
          autocomplete="off"
          [placeholder]="field.placeholder"
          [attr.aria-label]="label() + ' ' + field.part"
          [value]="parts()?.[field.part] ?? ''"
          (focus)="box.select()"
          (click)="box.select()"
          (input)="digitsOnly(box)"
          (change)="commit(field.part, box)"
        />
      }
      @if (hour12()) {
        <button
          type="button"
          class="period"
          [attr.aria-label]="label() + ' ' + period() + ', switch AM or PM'"
          (click)="togglePeriod()"
          (keydown)="periodKey($event)"
        >
          {{ period() }}
        </button>
      }
    </div>
  `,
  styles: `
    .row {
      display: flex;
      align-items: center;
      height: 46px;
      margin-top: 4px;
      padding: 0 6px;
      border: 1px solid #abadb3;
      border-radius: 4px;
      background: #fff;
    }
    .row:focus-within {
      border-color: #3c7fb1;
      box-shadow: 0 0 0 2px #bee6fd;
    }
    input {
      width: 44px;
      height: 38px;
      padding: 0;
      border: 0;
      border-radius: 4px;
      background: transparent;
      color: #000;
      font: inherit;
      font-size: 16px;
      text-align: center;
    }
    input:focus {
      background: #eaf6fd;
    }
    .period {
      width: 56px;
      height: 34px;
      margin-left: 8px;
      border: 1px solid #a7d9f5;
      border-radius: 4px;
      background: #e4f1fb;
      color: #000;
      font: inherit;
      font-weight: 700;
      cursor: pointer;
    }
  `,
})
export class TimeField {
  readonly label = input.required<string>();
  readonly value = input('');
  readonly hour12 = input(true);
  readonly valueChange = output<string>();

  // Updates immediately, so fast typing never reads a value the parent has not sent back yet.
  private readonly current = linkedSignal(() => this.value());

  readonly fields: { part: Part; placeholder: string }[] = [
    { part: 'hour', placeholder: 'HH' },
    { part: 'minute', placeholder: 'MM' },
    { part: 'second', placeholder: 'SS' },
  ];

  readonly parts = computed(() => {
    if (!this.current()) return null;
    const [h, minute, second = '00'] = this.current().split(':');
    return { hour: this.hour12() ? pad(Number(h) % 12 || 12) : h, minute, second };
  });

  readonly period = computed<Period>(() =>
    Number(this.current().split(':')[0]) < 12 ? 'AM' : 'PM',
  );

  digitsOnly(box: HTMLInputElement) {
    box.value = box.value.replace(/\D/g, '');
  }

  /** Saves a valid number; otherwise puts the previous one back. */
  commit(part: Part, box: HTMLInputElement) {
    const n = Number(box.value);
    const [min, max] = part !== 'hour' ? [0, 59] : this.hour12() ? [1, 12] : [0, 23];
    if (!box.value || n < min || n > max) {
      box.value = this.parts()?.[part] ?? '';
      if (document.activeElement === box) box.select();
      return;
    }
    box.value = pad(n);
    this.emit({ [part]: box.value }, this.period());
    // Fill the other boxes now, before Tab selects one. A later fill would drop that selection.
    const boxes = box.parentElement!.querySelectorAll('input');
    this.fields.forEach((field, i) => (boxes[i].value = this.parts()![field.part]));
  }

  togglePeriod() {
    this.emit({}, this.period() === 'AM' ? 'PM' : 'AM');
  }

  periodKey(event: KeyboardEvent) {
    const key = event.key.toLowerCase();
    if (key !== 'a' && key !== 'p') return;
    this.emit({}, key === 'a' ? 'AM' : 'PM');
  }

  private emit(change: Partial<Record<Part, string>>, period: Period) {
    const blank = { hour: this.hour12() ? '12' : '00', minute: '00', second: '00' };
    const next = { ...(this.parts() ?? blank), ...change };
    let hours = Number(next.hour);
    if (this.hour12()) hours = (hours % 12) + (period === 'PM' ? 12 : 0);
    const updated = `${pad(hours)}:${next.minute}:${next.second}`;
    this.current.set(updated);
    this.valueChange.emit(updated);
  }
}
