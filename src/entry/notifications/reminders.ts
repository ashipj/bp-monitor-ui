/**
 * The only file in the entry app that talks to the notification library
 * (react-native-notify-kit, the maintained Notifee-compatible fork).
 */
import notifee, {
  AlarmType,
  AndroidImportance,
  AndroidNotificationSetting,
  EventType,
  TriggerType,
  type Event,
  type Notification,
} from 'react-native-notify-kit';
import { api } from '../../api';
import type { Reading } from '../../api/types';
import { istDate } from '../../rules/ist';
import { effectivePause } from '../../rules/pause';
import { loadCachedPause, loadSettings } from '../storage';
import { PLAN_ID_RE, planReminders, REMINDER_TEXT, reminderId, type PlannedReminder, type ReminderKind } from './planReminders';
import {
  ACTION_SNOOZE,
  ACTION_TAKEN,
  nextSnooze,
  parseReminderData,
  reminderActions,
  snoozeId,
  type ReminderActionId,
  type ReminderData,
} from './snooze';

export const REMINDER_CHANNEL = 'reminders';

const ACTION_TITLES: Record<ReminderActionId, string> = {
  [ACTION_TAKEN]: 'Taken',
  [ACTION_SNOOZE]: 'Snooze 30 min',
};

export async function ensureReminderChannel(): Promise<void> {
  await notifee.createChannel({
    id: REMINDER_CHANNEL,
    name: 'Reminders',
    importance: AndroidImportance.HIGH,
    sound: 'default',
    vibration: true,
  });
}

function buildNotification(
  id: string,
  title: string,
  body: string,
  data: ReminderData,
  actions: ReminderActionId[],
  ongoing: boolean,
): Notification {
  return {
    id,
    title,
    body,
    data,
    android: {
      channelId: REMINDER_CHANNEL,
      importance: AndroidImportance.HIGH,
      ongoing,
      autoCancel: !ongoing,
      // Tapping the body opens the main screen.
      pressAction: { id: 'default', launchActivity: 'default' },
      actions: actions.map((a) => ({ title: ACTION_TITLES[a], pressAction: { id: a } })),
    },
  };
}

async function schedule(notification: Notification, timestamp: number): Promise<void> {
  await notifee.createTriggerNotification(notification, {
    type: TriggerType.TIMESTAMP,
    timestamp,
    alarmManager: { type: AlarmType.SET_EXACT_AND_ALLOW_WHILE_IDLE },
  });
}

/** Cancels the previous plan (not pending snoozes) and creates the new one. */
export async function applyPlan(plan: PlannedReminder[]): Promise<void> {
  await ensureReminderChannel();
  const existing = await notifee.getTriggerNotificationIds();
  const old = existing.filter((id) => PLAN_ID_RE.test(id));
  if (old.length) await notifee.cancelTriggerNotifications(old);
  for (const r of plan) {
    const data: ReminderData = { kind: r.kind, date: r.date, snoozeCount: '0' };
    await schedule(buildNotification(r.id, r.title, r.body, data, reminderActions(r.kind, 0), false), r.timestamp);
  }
}

/**
 * Re-plans reminders from settings, the cached pause and today's readings.
 * If today's readings are not given, fetches R2; if that fails, assumes none exist.
 */
export async function replanReminders(todayReadings?: Reading[]): Promise<void> {
  const now = new Date();
  const today = istDate(now);
  const [settings, cachedPause] = await Promise.all([loadSettings(), loadCachedPause()]);
  let readings = todayReadings;
  if (!readings) {
    const res = await api.getTodayReadings();
    readings = res.ok ? res.data.readings : [];
  }
  const plan = planReminders(
    {
      morningTime: settings.morningTime,
      nightTime: settings.nightTime,
      pause: effectivePause(cachedPause, today),
      todayReadings: readings,
    },
    now,
  );
  await applyPlan(plan);
}

/** The morning reminder clears when the app is opened (today's shown + snoozed copies). */
export async function clearMorningReminder(date: string): Promise<void> {
  await notifee.cancelDisplayedNotification(reminderId('morning', date));
  await notifee.cancelNotification(snoozeId('morning', date));
}

/** The night reminder clears when Taken succeeds. */
export async function clearNightReminder(date: string): Promise<void> {
  await notifee.cancelNotification(reminderId('night', date));
  await notifee.cancelNotification(snoozeId('night', date));
}

async function handleSnooze(notification: Notification, data: ReminderData): Promise<void> {
  if (notification.id) await notifee.cancelNotification(notification.id);
  const s = nextSnooze(data, new Date());
  const title = notification.title ?? (data.kind === 'night' ? REMINDER_TEXT.nightTitle : REMINDER_TEXT.morningTitle);
  const body = notification.body ?? (data.kind === 'night' ? REMINDER_TEXT.night : REMINDER_TEXT.morning);
  await schedule(buildNotification(s.id, title, body, s.data, s.actions, s.ongoing), s.timestamp);
}

async function handleTaken(notification: Notification, data: ReminderData): Promise<void> {
  const res = await api.confirmMedicineTaken();
  if (res.ok) {
    if (notification.id) await notifee.cancelNotification(notification.id);
    await clearNightReminder(data.date);
    await replanReminders();
    return;
  }
  // Keep the Taken action and tell Mom to try again.
  const count = Number(data.snoozeCount);
  await notifee.displayNotification(
    buildNotification(
      notification.id ?? reminderId(data.kind as ReminderKind, data.date),
      notification.title ?? REMINDER_TEXT.nightTitle,
      REMINDER_TEXT.takenFailed,
      data,
      reminderActions('night', count),
      true,
    ),
  );
}

/** Handles notification events in both foreground and background (headless) mode. */
export async function handleReminderEvent({ type, detail }: Event): Promise<void> {
  if (type !== EventType.ACTION_PRESS || !detail.notification) return;
  const data = parseReminderData(detail.notification.data);
  if (!data) return;
  const action = detail.pressAction?.id;
  try {
    if (action === ACTION_SNOOZE) await handleSnooze(detail.notification, data);
    else if (action === ACTION_TAKEN && data.kind === 'night') await handleTaken(detail.notification, data);
  } catch {
    // Never log values; the notification stays visible so Mom can retry.
  }
}

export function registerBackgroundHandler(): void {
  notifee.onBackgroundEvent(handleReminderEvent);
}

export function subscribeForegroundEvents(): () => void {
  return notifee.onForegroundEvent((event) => {
    void handleReminderEvent(event);
  });
}

// ---- Permissions and phone setup (section 10.2) ----

export interface ReminderSetupStatus {
  notificationsAllowed: boolean;
  exactAlarmsAllowed: boolean;
  batteryOptimised: boolean;
  hasPowerManager: boolean;
}

export async function requestNotificationPermission(): Promise<void> {
  await notifee.requestPermission();
}

export async function getSetupStatus(): Promise<ReminderSetupStatus> {
  const settings = await notifee.getNotificationSettings();
  const [batteryOptimised, power] = await Promise.all([
    notifee.isBatteryOptimizationEnabled(),
    notifee.getPowerManagerInfo(),
  ]);
  return {
    notificationsAllowed: settings.authorizationStatus >= 1,
    exactAlarmsAllowed: settings.android.alarm !== AndroidNotificationSetting.DISABLED,
    batteryOptimised,
    hasPowerManager: Boolean(power.activity),
  };
}

export const openAlarmSettings = () => notifee.openAlarmPermissionSettings();
export const openBatterySettings = () => notifee.openBatteryOptimizationSettings();
export const openPowerManagerSettings = () => notifee.openPowerManagerSettings();
export const openNotificationSettings = () => notifee.openNotificationSettings(REMINDER_CHANNEL);
