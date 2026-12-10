import { registerRootComponent } from 'expo';
import EntryApp from './EntryApp';
import { registerBackgroundHandler } from './notifications/reminders';

/** Entry variant start-up. Never imports @react-native-firebase (metro.config.js enforces it). */
export function register(): void {
  // Must be registered outside React so Taken / Snooze work while the app is closed.
  registerBackgroundHandler();
  registerRootComponent(EntryApp);
}
