import type { MedicineStatus } from '../api/types';
import { istDate, istParts } from './ist';

/** Section 4.6: status of date `date`, as seen at `now`. */
export function medicineStatus(date: string, confirmed: boolean, now: Date): MedicineStatus {
  if (confirmed) return 'taken';
  const today = istDate(now);
  if (date < today) return 'missed';
  if (date === today) {
    const p = istParts(now);
    if (p.hour * 60 + p.minute >= 21 * 60 + 30) return 'missed';
  }
  return 'pending';
}
