---
name: build-apk
description: Build the BP Monitor release APKs (entry for Mom, viewer for the owner). Use when the owner asks to build, rebuild or package an APK.
---

# Build APK

Builds signed release APKs with `npm run build:<variant>`. Never read or print secrets:
check only that files or settings **exist**. Do not commit, push or install anything
unless the owner asks.

## 1. Ask which variant

Ask the owner: `entry`, `viewer`, or `both`. For `both`, build `entry` first, then `viewer`,
one after the other (never in parallel: both use the same `android/` folder).

## 2. Check tools (no secrets)

Run these checks and report a short table (OK / missing). Stop and point to
`docs/TOOLING.md` and `docs/BUILD.md` for anything missing.

| Check | Command (PowerShell) | OK when |
|---|---|---|
| Node | `node -v` | prints a version (LTS) |
| JDK 17 | `java -version` | version 17 is reported |
| Android SDK | `$env:ANDROID_HOME` and `Test-Path "$env:ANDROID_HOME\platform-tools"` | set and True |
| Dependencies | `Test-Path node_modules` | True (else run `npm install`) |
| Env file | `Test-Path .env.<variant>` | True. **Existence only: never open, read or print it.** |
| Firebase (viewer only) | `Test-Path google-services.json` | True. Do not open it. |
| Keystore | `[bool]$env:BP_RELEASE_STORE_FILE` or `Select-String -Path "$env:USERPROFILE\.gradle\gradle.properties" -Pattern '^BP_RELEASE_STORE_FILE=' -Quiet` | True. Report only True/False, never the line. |

If `.env.<variant>` is missing, tell the owner to run the backend `setup-secrets` and
`write-api-url` skills/scripts with `--frontend-dir` pointing at this repo.

## 3. Build

Run `npm run build:<variant>` (it runs `expo prebuild --clean -p android`, then
`gradlew assembleRelease`, then copies the APK). Allow up to 20 minutes for a first build.
If it fails, summarise the first real error (not the whole log) and suggest the fix from
`docs/BUILD.md` (troubleshooting section).

## 4. Report

- The APK path: `dist-apk/bp-entry-release.apk` and/or `dist-apk/bp-viewer-release.apk`.
- Install steps:
  - USB: `adb install -r dist-apk\bp-<variant>-release.apk`
  - Or copy the file to the phone, open it, and allow "Install unknown apps" for the file
    manager when asked.
- Entry APK goes on Mom's phone; viewer APK goes on the owner's phone.

## 5. Remind the owner of phone setup

Point to `docs/PHONE-SETUP.md`:
- Entry: allow notifications and alarms, turn off battery optimisation (brand steps),
  lock the app in recents.
- Viewer: allow notifications, then open the app once so it registers for alerts.
- After installing both: enter 162/95 on the entry app; an alert should arrive on the
  viewer. Delete that reading afterwards.
