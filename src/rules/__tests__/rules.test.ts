import { slotOf } from '../slot';
import { isOutOfRange } from '../outOfRange';
import { isMorningMissed, nightSummaryLines, NIGHT_LINES } from '../checks';
import { effectivePause, isPauseActive } from '../pause';
import { medicineStatus } from '../medicine';
import type { Pause } from '../../api/types';

describe('Section 5 slots', () => {
  it.each([
    ['00:00', 'morning'],
    ['10:59', 'morning'],
    ['11:00', 'noon'],
    ['16:59', 'noon'],
    ['17:00', 'night'],
    ['23:59', 'night'],
  ])('%s -> %s', (time, slot) => {
    expect(slotOf(`2026-11-30T${time}:00+05:30`)).toBe(slot);
  });
});

describe('Section 5 out of range', () => {
  it.each([
    [150, 90, null, false],
    [151, 90, null, true],
    [150, 91, null, true],
    [110, 60, null, false],
    [109, 60, null, true],
    [110, 59, null, true],
    [120, 80, 50, false],
    [120, 80, 49, true],
    [120, 80, 100, false],
    [120, 80, 101, true],
    [120, 80, null, false],
  ] as [number, number, number | null, boolean][])('%i/%i pulse %p -> %p', (systolic, diastolic, pulse, expected) => {
    expect(isOutOfRange({ systolic, diastolic, pulse })).toBe(expected);
  });
});

describe('Section 5 night summary at 21:30', () => {
  const today = '2026-11-30';
  const pause: Pause = { startDate: '2026-11-29', endDate: '2026-12-05' };
  const L1 = NIGHT_LINES.bp;
  const L2 = NIGHT_LINES.medicine;
  const L3 = 'BP readings paused until 5 Dec.';

  it.each([
    ['BP yes, Med yes, no pause', true, true, null, []],
    ['BP no, Med yes, no pause', false, true, null, [L1]],
    ['BP yes, Med no, no pause', true, false, null, [L2]],
    ['BP no, Med no, no pause', false, false, null, [L1, L2]],
    ['BP n/a (no), Med yes, pause', false, true, pause, [L3]],
    ['BP n/a (yes), Med yes, pause', true, true, pause, [L3]],
    ['BP n/a (no), Med no, pause', false, false, pause, [L2, L3]],
    ['BP n/a (yes), Med no, pause', true, false, pause, [L2, L3]],
  ] as [string, boolean, boolean, Pause | null, string[]][])('%s', (_name, bp, med, p, expected) => {
    expect(nightSummaryLines(bp, med, p, today)).toEqual(expected);
  });
});

describe('Section 5 morning check at 11:00', () => {
  const today = '2026-11-30';
  const active: Pause = { startDate: '2026-11-30', endDate: '2026-12-02' };
  it('missed only with no morning reading and no active pause', () => {
    expect(isMorningMissed(false, null, today)).toBe(true);
    expect(isMorningMissed(true, null, today)).toBe(false);
    expect(isMorningMissed(false, active, today)).toBe(false);
    expect(isMorningMissed(true, active, today)).toBe(false);
  });
});

describe('Section 5 pause active', () => {
  const pause: Pause = { startDate: '2026-12-01', endDate: '2026-12-05' };
  it.each([
    ['2026-11-30', false],
    ['2026-12-01', true],
    ['2026-12-04', true],
    ['2026-12-05', false],
  ])('%s -> %p', (date, expected) => {
    expect(isPauseActive(pause, date)).toBe(expected);
  });

  it('a pause whose endDate <= today counts as no pause', () => {
    expect(effectivePause({ startDate: '2026-11-25', endDate: '2026-11-30' }, '2026-11-30')).toBeNull();
    expect(effectivePause(pause, '2026-11-30')).toEqual(pause);
  });
});

describe('Section 5 medicine status', () => {
  it.each([
    ['2026-11-29', '2026-11-30T12:00:00+05:30', 'missed'],
    ['2026-11-30', '2026-11-30T21:29:00+05:30', 'pending'],
    ['2026-11-30', '2026-11-30T21:30:00+05:30', 'missed'],
  ])('no confirmation: %s at %s -> %s', (date, now, expected) => {
    expect(medicineStatus(date, false, new Date(now))).toBe(expected);
  });

  it('any date with a confirmation is taken', () => {
    expect(medicineStatus('2026-11-29', true, new Date('2026-11-30T12:00:00+05:30'))).toBe('taken');
    expect(medicineStatus('2026-11-30', true, new Date('2026-11-30T08:00:00+05:30'))).toBe('taken');
  });
});
