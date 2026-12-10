import { planReminders, REMINDER_TEXT, type ReminderState } from '../planReminders';
import { nextSnooze, reminderActions, parseReminderData, MAX_SNOOZES } from '../snooze';

const base: ReminderState = { morningTime: '07:00', nightTime: '20:00', pause: null, todayReadings: [] };
const at = (s: string) => new Date(s);
const ids = (state: ReminderState, now: Date) => planReminders(state, now).map((p) => p.id);

describe('planReminders', () => {
  it('plans the next 7 days with stable IDs and exact IST times', () => {
    const plan = planReminders(base, at('2026-11-30T06:00:00+05:30'));
    expect(plan).toHaveLength(14);
    expect(plan[0]).toMatchObject({
      id: 'morning-2026-11-30',
      timestamp: at('2026-11-30T07:00:00+05:30').getTime(),
      body: REMINDER_TEXT.morning,
    });
    expect(plan[1]).toMatchObject({
      id: 'night-2026-11-30',
      timestamp: at('2026-11-30T20:00:00+05:30').getTime(),
      body: REMINDER_TEXT.night,
      medicineOnly: false,
    });
    expect(plan[13].id).toBe('night-2026-12-06');
  });

  it('skips reminders whose time has already passed today', () => {
    const list = ids(base, at('2026-11-30T12:00:00+05:30'));
    expect(list[0]).toBe('night-2026-11-30');
    expect(list).not.toContain('morning-2026-11-30');
    expect(list).toContain('morning-2026-12-01');
  });

  it('morning reading exists today: today\'s morning trigger is left out', () => {
    const state = { ...base, todayReadings: [{ slot: 'morning' as const, date: '2026-11-30' }] };
    const list = ids(state, at('2026-11-30T06:30:00+05:30'));
    expect(list).not.toContain('morning-2026-11-30');
    expect(list).toContain('morning-2026-12-01');
  });

  it('ignores readings that are not from today (IST)', () => {
    const state = { ...base, todayReadings: [{ slot: 'morning' as const, date: '2026-11-29' }] };
    expect(ids(state, at('2026-11-30T06:30:00+05:30'))).toContain('morning-2026-11-30');
  });

  it('night reading exists today: night trigger is medicine-only, and only today', () => {
    const state = { ...base, todayReadings: [{ slot: 'night' as const, date: '2026-11-30' }] };
    const plan = planReminders(state, at('2026-11-30T19:00:00+05:30'));
    expect(plan[0]).toMatchObject({ id: 'night-2026-11-30', body: REMINDER_TEXT.nightMedicineOnly, medicineOnly: true });
    expect(plan.find((p) => p.id === 'night-2026-12-01')?.body).toBe(REMINDER_TEXT.night);
  });

  it('a noon reading changes nothing', () => {
    const state = { ...base, todayReadings: [{ slot: 'noon' as const, date: '2026-11-30' }] };
    expect(planReminders(state, at('2026-11-30T06:00:00+05:30'))).toEqual(
      planReminders(base, at('2026-11-30T06:00:00+05:30')),
    );
  });

  it('pause-active dates: no morning, night is medicine-only; back on the end date', () => {
    const state = { ...base, pause: { startDate: '2026-11-30', endDate: '2026-12-02' } };
    const plan = planReminders(state, at('2026-11-30T06:00:00+05:30'));
    const list = plan.map((p) => p.id);
    expect(list).not.toContain('morning-2026-11-30');
    expect(list).not.toContain('morning-2026-12-01');
    expect(list).toContain('morning-2026-12-02');
    expect(plan.find((p) => p.id === 'night-2026-11-30')?.body).toBe(REMINDER_TEXT.nightMedicineOnly);
    expect(plan.find((p) => p.id === 'night-2026-12-01')?.medicineOnly).toBe(true);
    expect(plan.find((p) => p.id === 'night-2026-12-02')?.medicineOnly).toBe(false);
  });

  it('uses custom reminder times', () => {
    const plan = planReminders({ ...base, morningTime: '08:30', nightTime: '19:45' }, at('2026-11-30T06:00:00+05:30'));
    expect(plan[0].timestamp).toBe(at('2026-11-30T08:30:00+05:30').getTime());
    expect(plan[1].timestamp).toBe(at('2026-11-30T19:45:00+05:30').getTime());
  });

  describe('IST date edges', () => {
    it('just before IST midnight, today is still the IST date', () => {
      // 23:59 IST on 30 Nov = 18:29 UTC
      const list = ids(base, at('2026-11-30T18:29:00Z'));
      expect(list[0]).toBe('morning-2026-12-01');
      expect(list).toHaveLength(12); // both of today's triggers are past; 6 more days x 2
    });

    it('just after IST midnight, the plan starts on the new IST date (UTC is still the day before)', () => {
      // 00:01 IST on 1 Dec = 18:31 UTC on 30 Nov
      const plan = planReminders(base, at('2026-11-30T18:31:00Z'));
      expect(plan[0].id).toBe('morning-2026-12-01');
      expect(plan[0].timestamp).toBe(at('2026-12-01T07:00:00+05:30').getTime());
      expect(plan).toHaveLength(14);
      expect(plan[13].id).toBe('night-2026-12-07');
    });

    it('a reading from the previous IST day does not hide today\'s morning', () => {
      const state = { ...base, todayReadings: [{ slot: 'morning' as const, date: '2026-11-30' }] };
      expect(ids(state, at('2026-11-30T18:31:00Z'))).toContain('morning-2026-12-01');
    });
  });
});

describe('snooze', () => {
  const now = at('2026-11-30T20:00:00+05:30');

  it('first snooze: +30 min, count 1, still snoozable', () => {
    const s = nextSnooze({ kind: 'night', date: '2026-11-30', snoozeCount: '0' }, now);
    expect(s.id).toBe('night-2026-11-30-snooze');
    expect(s.timestamp).toBe(at('2026-11-30T20:30:00+05:30').getTime());
    expect(s.data.snoozeCount).toBe('1');
    expect(s.actions).toEqual(['taken', 'snooze']);
    expect(s.ongoing).toBe(false);
  });

  it('second snooze: count reaches 2, no snooze action, ongoing', () => {
    const s = nextSnooze({ kind: 'night', date: '2026-11-30', snoozeCount: '1' }, now);
    expect(s.data.snoozeCount).toBe(String(MAX_SNOOZES));
    expect(s.actions).toEqual(['taken']);
    expect(s.ongoing).toBe(true);
  });

  it('morning reminder has only Snooze, removed after two snoozes', () => {
    expect(reminderActions('morning', 0)).toEqual(['snooze']);
    expect(reminderActions('morning', 2)).toEqual([]);
    expect(nextSnooze({ kind: 'morning', date: '2026-11-30', snoozeCount: '1' }, now).ongoing).toBe(true);
  });

  it('two snoozes from 20:30 leave room before the 21:30 check', () => {
    const first = nextSnooze({ kind: 'night', date: '2026-11-30', snoozeCount: '0' }, at('2026-11-30T20:30:00+05:30'));
    const second = nextSnooze(first.data, new Date(first.timestamp));
    expect(second.timestamp).toBe(at('2026-11-30T21:30:00+05:30').getTime());
  });

  it('parses notification data defensively', () => {
    expect(parseReminderData({ kind: 'night', date: '2026-11-30' })).toEqual({
      kind: 'night',
      date: '2026-11-30',
      snoozeCount: '0',
    });
    expect(parseReminderData({ kind: 'other', date: 'x' })).toBeNull();
    expect(parseReminderData(undefined)).toBeNull();
  });
});
