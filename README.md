# BP Monitor: Android apps

One React Native (Expo, TypeScript) codebase that builds **two** Android APKs:

| Variant | App name | Package | For | Opens on |
|---|---|---|---|---|
| `entry` | BP Entry (teal icon) | `com.bpmonitor.bpentry` | Mom | The reading form |
| `viewer` | Mom's BP (indigo icon) | `com.bpmonitor.bpviewer` | The owner | Today and Yesterday |

The backend (AWS SAM) is a separate project. The shared contract (API, push payloads,
domain rules) is `bp-monitor-context.md` in the owner's context repo. **Never change the
contract here alone.**

## Quick start

```powershell
npm install
npm run typecheck
npm test
```

Building APKs needs JDK 17, the Android SDK, a release keystore, `.env.<variant>` files
(written by the backend scripts) and, for the viewer, `google-services.json`.
See [docs/TOOLING.md](docs/TOOLING.md) and [docs/BUILD.md](docs/BUILD.md).

```powershell
npm run build:entry    # -> dist-apk/bp-entry-release.apk
npm run build:viewer   # -> dist-apk/bp-viewer-release.apk
```

Or ask Claude Code to run the `build-apk` skill.

## Layout

```
app.config.ts             variant config (name, package, icon, plugins, extra from .env.<variant>)
index.ts                  imports the virtual module 'bp-variant'
metro.config.js           resolves 'bp-variant' to src/entry or src/viewer; blocks Firebase in entry
react-native.config.js    excludes React Native Firebase native code from the entry APK
plugins/withReleaseSigning.js   release keystore wiring that survives prebuild --clean
scripts/build-apk.mjs     prebuild -> gradlew assembleRelease -> dist-apk/
scripts/make-icons.mjs    placeholder icons (npm run icons)
src/api/                  contract types (section 6.2, unchanged) and client for R1–R11
src/rules/                validation, slots, out-of-range, pause, medicine, checks, aggregation + tests
src/entry/                Mom's app: form, today's list, settings, travel pause, reminders
src/entry/notifications/  planReminders (pure), snooze (pure), reminders.ts (notification library)
src/viewer/               owner's app: home, readings (table / chart / medicines), FCM
docs/                     BUILD, TOOLING, PHONE-SETUP, TESTING
```

## Key decisions

- **Notifications:** [`react-native-notify-kit`](https://www.npmjs.com/package/react-native-notify-kit),
  the maintained fork of Notifee with the same API. The original `@notifee/react-native`
  was archived in April 2026 and doesn't support the New Architecture that Expo SDK 58
  requires. All reminder calls live in `src/entry/notifications/reminders.ts`.
- **Entry never contains Firebase:** Metro resolves only the selected variant's code and
  throws if entry code imports `@react-native-firebase/*`. `react-native.config.js` also
  removes the Firebase native modules from the entry build.
- **Viewer foreground alerts** use notify-kit to create the `alerts` channel and to show a
  push that arrives while the app is open (FCM doesn't show those itself).
- **Time:** every date uses IST (`src/rules/ist.ts`), whatever time zone the phone is set to.
- **Rounding:** chart values are rounded to whole numbers, with 0.5 rounded up (owner confirmed, Q4).
- **Reminder limits:** the morning reminder must be before 11:00, and the night reminder no later than 20:30 (owner confirmed, Q3).
- **No secrets in git:** `.env.*`, `google-services.json`, keystores, `android/` and
  `dist-apk/` are git-ignored.
