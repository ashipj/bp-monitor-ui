import { aggregate, roundHalfUp, roundPoint, segments, type ChartMode } from '../aggregation';
import type { Reading, Slot } from '../../api/types';

const reading = (id: string, sys: number, dia: number, pulse: number | null, slot: Slot, time: string): Reading => ({
  id,
  systolic: sys,
  diastolic: dia,
  pulse,
  slot,
  date: '2026-11-30',
  takenAt: `2026-11-30T${time}:00+05:30`,
  createdAt: `2026-11-30T${time}:05+05:30`,
});

// Section 5 — Aggregation
const READINGS: Reading[] = [
  reading('a', 120, 80, 70, 'morning', '07:00'),
  reading('b', 130, 84, null, 'morning', '07:10'),
  reading('c', 140, 90, 80, 'night', '20:00'),
];

describe('Section 5 aggregation', () => {
  it.each([
    ['morning', 125, 82, 70],
    ['night', 140, 90, 80],
    ['noon', null, null, null],
    ['daily', 130, 85, 75],
  ] as [ChartMode, number | null, number | null, number | null][])('%s', (mode, sys, dia, pulse) => {
    const [point] = aggregate(READINGS, '2026-11-30', '2026-11-30', mode);
    expect(roundPoint(point)).toEqual({ date: '2026-11-30', systolic: sys, diastolic: dia, pulse });
  });

  it('daily diastolic is 84.67 before rounding', () => {
    const [point] = aggregate(READINGS, '2026-11-30', '2026-11-30', 'daily');
    expect(point.diastolic).toBeCloseTo(84.67, 2);
  });

  it('dates without readings are null (gaps)', () => {
    const points = aggregate(READINGS, '2026-11-29', '2026-12-01', 'daily');
    expect(points.map((p) => p.date)).toEqual(['2026-11-29', '2026-11-30', '2026-12-01']);
    expect(points[0]).toEqual({ date: '2026-11-29', systolic: null, diastolic: null, pulse: null });
    expect(points[2].systolic).toBeNull();
  });

  it('pulse is null when every reading has a null pulse', () => {
    const [p] = aggregate([reading('x', 120, 80, null, 'noon', '12:00')], '2026-11-30', '2026-11-30', 'noon');
    expect(p.pulse).toBeNull();
    expect(p.systolic).toBe(120);
  });
});

describe('rounding and segments', () => {
  it('rounds 0.5 up', () => {
    expect(roundHalfUp(84.5)).toBe(85);
    expect(roundHalfUp(84.49)).toBe(84);
    expect(roundHalfUp(null)).toBeNull();
  });

  it('never joins across a gap', () => {
    expect(segments([1, 2, null, 3, null, null, 4])).toEqual([
      [[0, 1], [1, 2]],
      [[3, 3]],
      [[6, 4]],
    ]);
  });
});
