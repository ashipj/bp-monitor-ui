import type { Pause } from '../api/types';

/** Section 4.5: active on date d when startDate <= d < endDate. */
export function isPauseActive(pause: Pause | null | undefined, date: string): boolean {
  if (!pause) return false;
  return pause.startDate <= date && date < pause.endDate;
}

/** A pause whose endDate <= today counts as no pause. */
export function effectivePause(pause: Pause | null | undefined, today: string): Pause | null {
  if (!pause || pause.endDate <= today) return null;
  return pause;
}

/** Field rule for PUT /pause: endDate must be after today. */
export function isValidPauseEnd(endDate: string, today: string): boolean {
  return endDate > today;
}
