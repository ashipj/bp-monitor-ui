import type { Pause } from '../api/types';
import { formatDMMM } from './ist';
import { isPauseActive } from './pause';

/**
 * Section 4.4. The backend runs these checks and sends the pushes; the pure rules are
 * mirrored here so the shared test cases in section 5 run in both projects.
 */

export const NIGHT_LINES = {
  bp: 'Night BP not entered.',
  medicine: 'Night medicine not confirmed.',
  paused: (endDate: string) => `BP readings paused until ${formatDMMM(endDate)}.`,
};

/** 11:00 check: missed only when there is no morning reading and no active pause. */
export function isMorningMissed(hasMorningReading: boolean, pause: Pause | null, today: string): boolean {
  return !hasMorningReading && !isPauseActive(pause, today);
}

/** 21:30 check: the lines of the night_summary push, in order. Empty -> no push. */
export function nightSummaryLines(
  hasNightReading: boolean,
  medicineTaken: boolean,
  pause: Pause | null,
  today: string,
): string[] {
  const paused = isPauseActive(pause, today);
  const lines: string[] = [];
  if (!paused && !hasNightReading) lines.push(NIGHT_LINES.bp);
  if (!medicineTaken) lines.push(NIGHT_LINES.medicine);
  if (paused && pause) lines.push(NIGHT_LINES.paused(pause.endDate));
  return lines;
}
