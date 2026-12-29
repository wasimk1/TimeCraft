import { Component, OnDestroy, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { dateDifference, timeDifference, timeSeconds } from './calculations';
import { TimeField } from './time-field';
const FORMAT_KEY = 'timecraft-hour-format';
function readHour12() {
  try {
    return localStorage.getItem(FORMAT_KEY) !== '24';
  } catch {
    return true;
  }
}

@Component({
  selector: 'app-root',
  imports: [FormsModule, DecimalPipe, TimeField],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit, OnDestroy {
  readonly hour12 = signal(readHour12());
  private readonly now = signal(new Date());
  // Recalculated on every tick and whenever the 12/24 hour choice changes.
  readonly clocks = computed(() =>
    [
      { city: 'Mumbai', timeZone: 'Asia/Kolkata' },
      { city: 'Dubai', timeZone: 'Asia/Dubai' },
    ].map(({ city, timeZone }) => ({
      city,
      time: new Intl.DateTimeFormat('en-US', {
        timeZone,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: this.hour12() ? 'h12' : 'h23',
      }).format(this.now()),
    })),
  );
  private timer?: ReturnType<typeof setInterval>;

  ngOnInit() {
    this.timer = setInterval(() => this.now.set(new Date()), 1000);
  }
  ngOnDestroy() {
    clearInterval(this.timer);
  }
  setHour12(value: boolean) {
    this.hour12.set(value);
    try {
      localStorage.setItem(FORMAT_KEY, value ? '12' : '24');
    } catch {
      // Storage can be blocked; the choice then lasts until reload.
    }
  }
  formatTime(value: string) {
    if (!this.hour12() || !value) return value;
    const [h, m, sec = '00'] = value.split(':');
    const hours = Number(h);
    return `${String(hours % 12 || 12).padStart(2, '0')}:${m}:${sec} ${hours < 12 ? 'AM' : 'PM'}`;
  }
  readonly timeFields = [
    { key: 'startTime', label: 'Start time' },
    { key: 'endTime', label: 'End time' },
  ] as const;
  mode: 'date' | 'time' = 'date';
  startDate = '';
  endDate = '';
  startTime = '';
  endTime = '';
  includeEndDay = false;
  error = '';
  dateResult: ReturnType<typeof dateDifference> | null = null;
  timeResult: ReturnType<typeof timeDifference> | null = null;
  switchMode(mode: 'date' | 'time') {
    this.mode = mode;
    this.error = '';
  }
  clearResult() {
    this.error = '';
    this.mode === 'date' ? (this.dateResult = null) : (this.timeResult = null);
  }
  calculate() {
    this.clearResult();
    try {
      if (this.mode === 'date')
        this.dateResult = dateDifference(this.startDate, this.endDate, this.includeEndDay);
      else this.timeResult = timeDifference(this.startTime, this.endTime);
      this.showResult();
    } catch (error) {
      this.error = (error as Error).message;
    }
  }
  // On small screens the result sits below the form, so bring it into view.
  private showResult() {
    setTimeout(() =>
      document.getElementById('result')?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' }),
    );
  }
  reset() {
    this.clearResult();
    if (this.mode === 'date') {
      this.startDate = this.endDate = '';
      this.includeEndDay = false;
    } else this.startTime = this.endTime = '';
  }
  updateInclusion() {
    if (this.dateResult) this.calculate();
    else this.clearResult();
  }
  setEndDateToday() {
    const today = new Date();
    this.endDate = [
      String(today.getFullYear()).padStart(4, '0'),
      String(today.getMonth() + 1).padStart(2, '0'),
      String(today.getDate()).padStart(2, '0'),
    ].join('-');
    this.clearResult();
  }
  // Shortcuts change only their own field, relative to its value (or now).
  quickFill(field: 'startTime' | 'endTime', minutes: number) {
    this.clearResult();
    const now = new Date();
    const current = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
    const base = minutes === 0 || !this[field] ? current : timeSeconds(this[field]);
    const total = (base + minutes * 60) % 86400;
    this[field] = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60]
      .map((value) => String(value).padStart(2, '0'))
      .join(':');
  }
}
