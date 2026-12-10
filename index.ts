// The variant module is chosen at bundle time by metro.config.js from APP_VARIANT:
// entry  -> src/entry/register.ts
// viewer -> src/viewer/register.ts
// This keeps viewer-only code (and @react-native-firebase) out of the entry bundle.
import { register } from 'bp-variant';

register();
