import type { Pause, Slot } from '../../api/types';
import { addDays, istDate, istToEpoch, parseClock } from '../../rules/ist';
import { isPauseActive } from '../../rules/pause';

/** Section 10.2 reminder texts. */
export const REMINDER_TEXT = {
  morningTitle: 'Morning reminder',
  nightTitle: 'Night reminder',
  morning: 'Time to measure your morning BP',
  night: 'Measure your night BP and take your medicines',
  nightMedicineOnly: 'Take your night medicines',
  takenFailed: 'Could not save — check your internet and tap Taken again',
} as const;

export const PLAN_DAYS = 7;
export const DEFAULT_MORNING_TIME = '07:00';
export const DEFAULT_NIGHT_TIME = '20:00';

export type ReminderKind = 'morning' | 'night';

export interface ReminderState {
  /** "HH:mm" IST */
  morningTime: string;
  /** "HH:mm" IST */
  nightTime: string;
  pause: Pause | null;
  /** Today's readings from R2 (empty if R2 failed). Only slot and date are used. */
  todayReadings: { slot: Slot; date: string }[];
}

export interface PlannedReminder {
  /** Stable ID, e.g. "morning-2026-12-01" */
  id: string;
  kind: ReminderKind;
  date: string;
  /** Epoch ms of the one-off trigger */
  timestamp: number;
  title: string;
  body: string;
  medicineOnly: boolean;
}

/** Matches IDs produced by planReminders (not snoozes). */
export const PLAN_ID_RE = /^(morning|night)-\d{4}-\d{2}-\d{2}$/;

export const reminderId = (kind: ReminderKind, date: string) => `${kind}-${date}`;

/**
 * Pure planner: one-off triggers for the next 7 IST dates (today + 6), skipping times
 * already past. Applied by cancelling the old plan and creating these (reminders.ts).
 */
export function planReminders(state: ReminderState, now: Date): PlannedReminder[] {
  const today = istDate(now);
  const morningMin = parseClock(state.morningTime) ?? parseClock(DEFAULT_MORNING_TIME)!;
  const nightMin = parseClock(state.nightTime) ?? parseClock(DEFAULT_NIGHT_TIME)!;
  const todaySlots = new Set(state.todayReadings.filter((r) => r.date === today).map((r) => r.slot));

  const plan: PlannedReminder[] = [];
  for (let i = 0; i < PLAN_DAYS; i++) {
    const date = addDays(today, i);
    const paused = isPauseActive(state.pause, date);

    // Morning: left out on pause-active dates, and today if a morning reading exists.
    const skipMorning = paused || (date === today && todaySlots.has('morning'));
    const morningAt = istToEpoch(date, Math.floor(morningMin / 60), morningMin % 60);
    if (!skipMorning && morningAt > now.getTime()) {
      plan.push({
        id: reminderId('morning', date),
        kind: 'morning',
        date,
        timestamp: morningAt,
        title: REMINDER_TEXT.morningTitle,
        body: REMINDER_TEXT.morning,
        medicineOnly: false,
      });
    }

    // Night: always scheduled; medicine-only when a night reading exists today or paused.
    const nightAt = istToEpoch(date, Math.floor(nightMin / 60), nightMin % 60);
    if (nightAt > now.getTime()) {
      const medicineOnly = paused || (date === today && todaySlots.has('night'));
      plan.push({
        id: reminderId('night', date),
        kind: 'night',
        date,
        timestamp: nightAt,
        title: REMINDER_TEXT.nightTitle,
        body: medicineOnly ? REMINDER_TEXT.nightMedicineOnly : REMINDER_TEXT.night,
        medicineOnly,
      });
    }
  }
  return plan;
}
