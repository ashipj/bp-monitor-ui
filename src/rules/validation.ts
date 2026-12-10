import type { FieldError } from '../api/types';
import { istDate, parseIstDateTime } from './ist';

/** Section 4.1. The backend decides what is saved; this gives Mom instant feedback. */

export type ReadingField = 'systolic' | 'diastolic' | 'pulse' | 'takenAt';

export const LABELS: Record<ReadingField, string> = {
  systolic: 'upper number (systolic)',
  diastolic: 'lower number (diastolic)',
  pulse: 'pulse',
  takenAt: 'time',
};

export const RANGES = {
  systolic: { min: 90, max: 250 },
  diastolic: { min: 40, max: 110 },
  pulse: { min: 20, max: 200 },
} as const;

/** Allowed clock skew for takenAt in the future. */
export const FUTURE_SKEW_MS = 2 * 60 * 1000;

export const messages = {
  required: (label: string) => `Please enter the ${label}.`,
  not_integer: (label: string) => `The ${label} must be a whole number.`,
  out_of_range: (label: string, min: number, max: number) => `The ${label} must be between ${min} and ${max}.`,
  diastolic_above_systolic: "The lower number can't be higher than the upper number.",
  future_time: "The time can't be in the future.",
  not_today: "Only today's readings can be entered.",
  invalid_format: 'Please pick a valid time.',
};

export interface ReadingInput {
  systolic?: unknown;
  diastolic?: unknown;
  pulse?: unknown;
  takenAt?: unknown;
}

const isMissing = (v: unknown) => v === undefined || v === null || v === '';

function checkNumber(
  field: 'systolic' | 'diastolic' | 'pulse',
  value: unknown,
  required: boolean,
): FieldError | null | 'skip' {
  const label = LABELS[field];
  if (isMissing(value)) {
    return required ? { field, code: 'required', message: messages.required(label) } : 'skip';
  }
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value)) {
    return { field, code: 'not_integer', message: messages.not_integer(label) };
  }
  const { min, max } = RANGES[field];
  if (value < min || value > max) {
    return { field, code: 'out_of_range', message: messages.out_of_range(label, min, max) };
  }
  return null;
}

/**
 * Validates a reading at time `now`. Reports every failing field (one error per field).
 */
export function validateReading(input: ReadingInput, now: Date): FieldError[] {
  const errors: FieldError[] = [];

  const sys = checkNumber('systolic', input.systolic, true);
  const dia = checkNumber('diastolic', input.diastolic, true);
  const pul = checkNumber('pulse', input.pulse, false);
  if (sys && sys !== 'skip') errors.push(sys);

  if (dia && dia !== 'skip') {
    errors.push(dia);
  } else if (sys === null && dia === null && (input.diastolic as number) > (input.systolic as number)) {
    // Only when both values passed their own checks.
    errors.push({ field: 'diastolic', code: 'diastolic_above_systolic', message: messages.diastolic_above_systolic });
  }

  if (pul && pul !== 'skip') errors.push(pul);

  if (isMissing(input.takenAt)) {
    errors.push({ field: 'takenAt', code: 'required', message: messages.required(LABELS.takenAt) });
  } else {
    const parsed = parseIstDateTime(input.takenAt);
    if (!parsed) {
      errors.push({ field: 'takenAt', code: 'invalid_format', message: messages.invalid_format });
    } else if (parsed.epochMs > now.getTime() + FUTURE_SKEW_MS) {
      errors.push({ field: 'takenAt', code: 'future_time', message: messages.future_time });
    } else if (parsed.date !== istDate(now)) {
      errors.push({ field: 'takenAt', code: 'not_today', message: messages.not_today });
    }
  }

  return errors;
}

/** Converts a form text value to what the API expects: '' -> undefined, else a number (NaN stays invalid). */
export function parseFormNumber(text: string): number | undefined {
  const t = text.trim();
  if (t === '') return undefined;
  return Number(t);
}
