/**
 * Viewer-only push handling (section 7). This is the only place that imports
 * @react-native-firebase; the entry bundle can never reach it (metro.config.js).
 */
import { getApp } from '@react-native-firebase/app';
import {
  getInitialNotification,
  getMessaging,
  getToken,
  onMessage,
  onNotificationOpenedApp,
  onTokenRefresh,
  setBackgroundMessageHandler,
  type RemoteMessage,
} from '@react-native-firebase/messaging';
import notifee, { AndroidImportance, EventType } from 'react-native-notify-kit';
import { api } from '../api';

export const ALERT_CHANNEL = 'alerts';

const messaging = () => getMessaging(getApp());

/** Called at module load (outside React). The system shows notification messages itself. */
export function registerBackgroundHandlers(): void {
  setBackgroundMessageHandler(messaging(), async () => undefined);
  notifee.onBackgroundEvent(async () => undefined);
}

export async function createAlertChannel(): Promise<void> {
  await notifee.createChannel({
    id: ALERT_CHANNEL,
    name: 'Alerts',
    importance: AndroidImportance.HIGH,
    sound: 'default',
    vibration: true,
  });
}

async function registerToken(token: string): Promise<void> {
  if (!token) return;
  // R11; failures are retried on the next start or token refresh. Never log the token.
  await api.registerDevice({ fcmToken: token });
}

async function showForeground(message: RemoteMessage): Promise<void> {
  const title = message.notification?.title;
  const body = message.notification?.body;
  if (!title && !body) return;
  const data: Record<string, string> = {};
  for (const [k, v] of Object.entries(message.data ?? {})) if (typeof v === 'string') data[k] = v;
  await notifee.displayNotification({
    title,
    body,
    data,
    android: {
      channelId: ALERT_CHANNEL,
      importance: AndroidImportance.HIGH,
      pressAction: { id: 'default', launchActivity: 'default' },
    },
  });
}

/**
 * Start-up: permission, `alerts` channel, token -> R11, refresh -> R11,
 * foreground display and taps -> Home. Returns an unsubscribe function.
 */
export async function startPush(openHome: () => void): Promise<() => void> {
  await notifee.requestPermission().catch(() => undefined);
  await createAlertChannel();

  const m = messaging();
  try {
    await registerToken(await getToken(m));
  } catch {
    // No network or Play services issue; next refresh/start will retry.
  }

  const unsubs = [
    onTokenRefresh(m, (t) => void registerToken(t).catch(() => undefined)),
    onMessage(m, (msg) => void showForeground(msg).catch(() => undefined)),
    onNotificationOpenedApp(m, () => openHome()),
    notifee.onForegroundEvent(({ type }) => {
      if (type === EventType.PRESS) openHome();
    }),
  ];

  if (await getInitialNotification(m).catch(() => null)) openHome();

  return () => unsubs.forEach((u) => u());
}
