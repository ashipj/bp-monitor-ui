import { registerRootComponent } from 'expo';
import ViewerApp from './ViewerApp';
import { registerBackgroundHandlers } from './fcm';

/** Viewer variant start-up. */
export function register(): void {
  registerBackgroundHandlers();
  registerRootComponent(ViewerApp);
}
