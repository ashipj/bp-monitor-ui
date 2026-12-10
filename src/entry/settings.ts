import { parseClock } from '../rules/ist';
import { DEFAULT_MORNING_TIME, DEFAULT_NIGHT_TIME } from './notifications/planReminders';

export type TextSize = 'medium' | 'large';

export interface EntrySettings {
  morningTime: string; // "HH:mm"
  nightTime: string; // "HH:mm"
  textSize: TextSize;
}

export const DEFAULT_SETTINGS: EntrySettings = {
  morningTime: DEFAULT_MORNING_TIME,
  nightTime: DEFAULT_NIGHT_TIME,
  textSize: 'medium',
};

/** Base font sizes in sp (section 10.2). */
export const FONT_SIZE: Record<TextSize, number> = { medium: 18, large: 22 };

export const SETTINGS_MESSAGES = {
  morning: 'The morning reminder must be before 11:00.',
  night: "The night reminder can't be later than 20:30.",
};

/**
 * Confirmed by the owner (Q3): morning before 11:00 (the 11:00 check), and night no later
 * than 20:30 so two 30-minute snoozes fit before the 21:30 check.
 */
export function validateReminderTimes(morningTime: string, nightTime: string): {
  morning?: string;
  night?: string;
} {
  const errors: { morning?: string; night?: string } = {};
  const m = parseClock(morningTime);
  const n = parseClock(nightTime);
  if (m === null || m >= 11 * 60) errors.morning = SETTINGS_MESSAGES.morning;
  if (n === null || n > 20 * 60 + 30) errors.night = SETTINGS_MESSAGES.night;
  return errors;
}
