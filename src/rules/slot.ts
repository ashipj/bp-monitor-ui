import type { Slot } from '../api/types';
import { parseIstDateTime } from './ist';

/**
 * Section 4.2 (fixed): morning 00:00–11:00, noon 11:00–17:00, night 17:00–24:00 IST.
 * The stored slot comes from the backend; the frontend uses this only to plan reminders.
 */
export function slotForMinutes(minutesAfterMidnight: number): Slot {
  if (minutesAfterMidnight < 11 * 60) return 'morning';
  if (minutesAfterMidnight < 17 * 60) return 'noon';
  return 'night';
}

export function slotOf(takenAt: string): Slot {
  const p = parseIstDateTime(takenAt);
  if (!p) throw new Error('invalid takenAt');
  return slotForMinutes(p.hour * 60 + p.minute);
}
