import { validateReminderTimes, SETTINGS_MESSAGES } from '../settings';

describe('reminder time limits (Q3)', () => {
  it('accepts the defaults and the limits', () => {
    expect(validateReminderTimes('07:00', '20:00')).toEqual({});
    expect(validateReminderTimes('10:59', '20:30')).toEqual({});
  });

  it('morning must be before 11:00', () => {
    expect(validateReminderTimes('11:00', '20:00')).toEqual({ morning: SETTINGS_MESSAGES.morning });
  });

  it('night must be no later than 20:30', () => {
    expect(validateReminderTimes('07:00', '20:31')).toEqual({ night: SETTINGS_MESSAGES.night });
  });
});
