import type { ReminderKind } from './planReminders';

export const SNOOZE_MINUTES = 30;
export const MAX_SNOOZES = 2;

export const ACTION_TAKEN = 'taken';
export const ACTION_SNOOZE = 'snooze';

export type ReminderActionId = typeof ACTION_TAKEN | typeof ACTION_SNOOZE;

/** Data stored on every reminder notification (all values are strings). */
export interface ReminderData {
  kind: ReminderKind;
  date: string;
  snoozeCount: string;
  [key: string]: string;
}

export const snoozeId = (kind: ReminderKind, date: string) => `${kind}-${date}-snooze`;

/** Actions shown for a reminder: night has Taken; Snooze until it was used twice. */
export function reminderActions(kind: ReminderKind, snoozeCount: number): ReminderActionId[] {
  const actions: ReminderActionId[] = [];
  if (kind === 'night') actions.push(ACTION_TAKEN);
  if (snoozeCount < MAX_SNOOZES) actions.push(ACTION_SNOOZE);
  return actions;
}

/** Once snoozed twice, the reminder stays (ongoing) until the app opens / Taken succeeds. */
export const isOngoing = (snoozeCount: number) => snoozeCount >= MAX_SNOOZES;

export interface SnoozePlan {
  id: string;
  timestamp: number;
  data: ReminderData;
  actions: ReminderActionId[];
  ongoing: boolean;
}

export function parseReminderData(data: Record<string, unknown> | undefined): ReminderData | null {
  if (!data) return null;
  const kind = data.kind;
  if ((kind !== 'morning' && kind !== 'night') || typeof data.date !== 'string') return null;
  const count = Number(data.snoozeCount ?? '0');
  return { kind, date: data.date, snoozeCount: String(Number.isFinite(count) ? count : 0) };
}

/** Pure: what to schedule when Snooze is tapped at `now`. */
export function nextSnooze(data: ReminderData, now: Date): SnoozePlan {
  const count = Number(data.snoozeCount) + 1;
  return {
    id: snoozeId(data.kind, data.date),
    timestamp: now.getTime() + SNOOZE_MINUTES * 60 * 1000,
    data: { kind: data.kind, date: data.date, snoozeCount: String(count) },
    actions: reminderActions(data.kind, count),
    ongoing: isOngoing(count),
  };
}
