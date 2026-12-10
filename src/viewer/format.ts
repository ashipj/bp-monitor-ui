import type { MedicineStatus, Reading } from '../api/types';
import type { ApiFailure } from '../api/client';
import { MESSAGES } from '../api/client';
import { formatTime } from '../rules/ist';

export const MEDICINE_LABEL: Record<MedicineStatus, string> = {
  taken: 'Taken',
  missed: 'Missed',
  pending: 'Pending',
};

/** "08:15  162/95, pulse 88" */
export function readingLine(r: Reading): string {
  return `${formatTime(r.takenAt)}  ${r.systolic}/${r.diastolic}${r.pulse !== null ? `, pulse ${r.pulse}` : ''}`;
}

/** Viewer error text (section 6.4); shown with a Retry button. */
export function viewerError(res: ApiFailure): string {
  if (res.kind === 'offline') return MESSAGES.viewerOffline;
  if (res.kind === 'auth') return MESSAGES.setup;
  if (res.kind === 'bad_request' && res.details.length) return res.details.map((d) => d.message).join('\n');
  return MESSAGES.server;
}
