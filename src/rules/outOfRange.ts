/**
 * Section 4.3 (all comparisons strict). The backend owns the alert; this mirrors the
 * rule so both projects pass the same test cases.
 */
export function isOutOfRange(r: { systolic: number; diastolic: number; pulse: number | null }): boolean {
  return (
    r.systolic > 150 ||
    r.diastolic > 90 ||
    r.systolic < 110 ||
    r.diastolic < 60 ||
    (r.pulse !== null && r.pulse > 100) ||
    (r.pulse !== null && r.pulse < 50)
  );
}
