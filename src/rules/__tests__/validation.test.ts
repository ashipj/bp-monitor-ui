import { validateReading, parseFormNumber, type ReadingInput } from '../validation';

// Section 5 — Validation. now = 2026-11-30T12:00:00+05:30
const NOW = new Date('2026-11-30T12:00:00+05:30');
const AT_0800 = '2026-11-30T08:00:00+05:30';

const codes = (input: ReadingInput) =>
  validateReading(input, NOW).map((e) => `${e.field}:${e.code}`);

describe('Section 5 validation cases', () => {
  const cases: [string, ReadingInput, string[]][] = [
    ['V1', { systolic: 120, diastolic: 80, pulse: null, takenAt: AT_0800 }, []],
    ['V2', { systolic: 90, diastolic: 40, pulse: 20, takenAt: '2026-11-30T00:00:00+05:30' }, []],
    ['V3', { systolic: 250, diastolic: 110, pulse: 200, takenAt: '2026-11-30T12:00:00+05:30' }, []],
    ['V4', { systolic: 89, diastolic: 80, pulse: null, takenAt: AT_0800 }, ['systolic:out_of_range']],
    ['V5', { systolic: 251, diastolic: 80, pulse: null, takenAt: AT_0800 }, ['systolic:out_of_range']],
    ['V6', { systolic: 120, diastolic: 39, pulse: null, takenAt: AT_0800 }, ['diastolic:out_of_range']],
    ['V7', { systolic: 120, diastolic: 111, pulse: null, takenAt: AT_0800 }, ['diastolic:out_of_range']],
    ['V8', { systolic: 100, diastolic: 100, pulse: null, takenAt: AT_0800 }, []],
    ['V9', { systolic: 100, diastolic: 101, pulse: null, takenAt: AT_0800 }, ['diastolic:diastolic_above_systolic']],
    ['V10', { systolic: 120, diastolic: 80, pulse: 19, takenAt: AT_0800 }, ['pulse:out_of_range']],
    ['V11', { systolic: 120, diastolic: 80, pulse: 201, takenAt: AT_0800 }, ['pulse:out_of_range']],
    ['V12', { systolic: 120.5, diastolic: 80, pulse: null, takenAt: AT_0800 }, ['systolic:not_integer']],
    ['V13', { pulse: null, takenAt: AT_0800 }, ['systolic:required', 'diastolic:required']],
    ['V14', { systolic: 120, diastolic: 80, pulse: null, takenAt: '2026-11-30T12:02:00+05:30' }, []],
    ['V15', { systolic: 120, diastolic: 80, pulse: null, takenAt: '2026-11-30T12:03:00+05:30' }, ['takenAt:future_time']],
    ['V16', { systolic: 120, diastolic: 80, pulse: null, takenAt: '2026-11-29T23:59:00+05:30' }, ['takenAt:not_today']],
    ['V17', { systolic: 120, diastolic: 80, pulse: null, takenAt: '2026-11-30T08:00:00Z' }, ['takenAt:invalid_format']],
  ];

  it.each(cases)('%s', (_id, input, expected) => {
    expect(codes(input)).toEqual(expected);
  });
});

describe('validation messages and edge cases', () => {
  it('uses the exact message texts from section 4.1', () => {
    const errs = validateReading({ takenAt: 'x', pulse: 300, systolic: 'abc' }, NOW);
    expect(errs).toEqual([
      { field: 'systolic', code: 'not_integer', message: 'The upper number (systolic) must be a whole number.' },
      { field: 'diastolic', code: 'required', message: 'Please enter the lower number (diastolic).' },
      { field: 'pulse', code: 'out_of_range', message: 'The pulse must be between 20 and 200.' },
      { field: 'takenAt', code: 'invalid_format', message: 'Please pick a valid time.' },
    ]);
  });

  it('diastolic_above_systolic message', () => {
    expect(validateReading({ systolic: 100, diastolic: 101, takenAt: AT_0800 }, NOW)[0].message).toBe(
      "The lower number can't be higher than the upper number.",
    );
  });

  it('skips diastolic_above_systolic when systolic failed its own check', () => {
    expect(codes({ systolic: 89, diastolic: 100, takenAt: AT_0800 })).toEqual(['systolic:out_of_range']);
  });

  it('pulse may be missing', () => {
    expect(codes({ systolic: 120, diastolic: 80, takenAt: AT_0800 })).toEqual([]);
  });

  it('takenAt is required', () => {
    expect(codes({ systolic: 120, diastolic: 80 })).toEqual(['takenAt:required']);
  });

  it('rejects impossible calendar times', () => {
    expect(codes({ systolic: 120, diastolic: 80, takenAt: '2026-11-31T08:00:00+05:30' })).toEqual([
      'takenAt:invalid_format',
    ]);
  });

  it('parseFormNumber', () => {
    expect(parseFormNumber('')).toBeUndefined();
    expect(parseFormNumber(' 120 ')).toBe(120);
    expect(parseFormNumber('12a')).toBeNaN();
  });
});
