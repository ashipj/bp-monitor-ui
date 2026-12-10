import { addDays, daysInclusive, formatDayLabel, istDate, istDateTime, parseIstDateTime } from '../ist';

describe('IST helpers', () => {
  it('uses the IST date regardless of UTC date', () => {
    // 2026-11-30 19:00 UTC = 2026-12-01 00:30 IST
    expect(istDate(new Date('2026-11-30T19:00:00Z'))).toBe('2026-12-01');
    expect(istDate(new Date('2026-11-30T18:29:59Z'))).toBe('2026-11-30');
  });

  it('formats contract date-times', () => {
    expect(istDateTime(new Date('2026-11-30T02:45:04Z'))).toBe('2026-11-30T08:15:04+05:30');
  });

  it('parses only the +05:30 form', () => {
    expect(parseIstDateTime('2026-11-30T08:15:00+05:30')?.date).toBe('2026-11-30');
    expect(parseIstDateTime('2026-11-30T08:15:00+00:00')).toBeNull();
    expect(parseIstDateTime('2026-11-30T08:15+05:30')).toBeNull();
  });

  it('date arithmetic', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(daysInclusive('2026-11-24', '2026-11-30')).toBe(7);
  });

  it('formats day labels like the push body', () => {
    expect(formatDayLabel('2026-11-30')).toBe('Mon 30 Nov');
  });
});
