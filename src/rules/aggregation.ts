import type { Reading, Slot } from '../api/types';
import { datesInRange } from './ist';

/** Section 4.7 (viewer charts). */

export type ChartMode = Slot | 'daily';

export interface ChartPoint {
  date: string;
  systolic: number | null;
  diastolic: number | null;
  pulse: number | null;
}

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/** Raw (unrounded) averages per date from `from` to `to`, inclusive. Null = gap. */
export function aggregate(readings: Reading[], from: string, to: string, mode: ChartMode): ChartPoint[] {
  const byDate = new Map<string, Reading[]>();
  for (const r of readings) {
    if (mode !== 'daily' && r.slot !== mode) continue;
    const list = byDate.get(r.date) ?? [];
    list.push(r);
    byDate.set(r.date, list);
  }
  return datesInRange(from, to).map((date) => {
    const list = byDate.get(date) ?? [];
    return {
      date,
      systolic: average(list.map((r) => r.systolic)),
      diastolic: average(list.map((r) => r.diastolic)),
      pulse: average(list.filter((r) => r.pulse !== null).map((r) => r.pulse as number)),
    };
  });
}

/** Display rounding: nearest whole number, 0.5 rounds up (confirmed by the owner, Q4). */
export function roundHalfUp(value: number | null): number | null {
  if (value === null) return null;
  return Math.floor(value + 0.5);
}

export function roundPoint(p: ChartPoint): ChartPoint {
  return {
    date: p.date,
    systolic: roundHalfUp(p.systolic),
    diastolic: roundHalfUp(p.diastolic),
    pulse: roundHalfUp(p.pulse),
  };
}

/**
 * Splits a series at nulls into continuous segments, so a line is never joined across a gap.
 * Each segment holds [index, value] pairs.
 */
export function segments(values: (number | null)[]): [number, number][][] {
  const out: [number, number][][] = [];
  let current: [number, number][] = [];
  values.forEach((v, i) => {
    if (v === null) {
      if (current.length) out.push(current);
      current = [];
    } else {
      current.push([i, v]);
    }
  });
  if (current.length) out.push(current);
  return out;
}
