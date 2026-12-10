# Building the APKs

## 1. Prerequisites

- Node.js LTS and npm
- JDK 17 (`JAVA_HOME` set)
- Android SDK (`ANDROID_HOME` set, platform-tools on PATH)
- `npm install` has been run in the repo

[TOOLING.md](TOOLING.md) lists what's missing on this PC and how to install it.

## 2. Firebase (viewer only)

The viewer gets alerts through Firebase Cloud Messaging. The entry app doesn't use Firebase.

> **The package must match.** The viewer's Android package is set in `app.config.ts`
> (`VARIANTS.viewer.package`, currently `com.bpmonitor.bpviewer`). It must be **exactly**
> the package you registered in Firebase. If you registered a different one, either:
> - change `VARIANTS.viewer.package` to the registered package, or
> - add another Android app in Firebase with `com.bpmonitor.bpviewer` and download its
>   `google-services.json`.

Steps:
1. In the Firebase console, open the project and go to **Project settings > General > Your apps**.
2. Select the Android app with the viewer package (or add it), and download
   `google-services.json`.
3. Put it in the **repo root**: `bp-monitor-ui/google-services.json`. It's git-ignored;
   never commit it.
4. The backend needs a **service-account key** from **Project settings > Service accounts >
   Generate new private key**. Give its file path to the backend `setup-secrets` skill, and
   keep the key out of this repo.

## 3. Release keystore

Both APKs are signed with one local keystore. **Back it up.** Without it you can't update
an installed app, only uninstall and reinstall it, which loses the app's settings.

1. Create it **outside** the repo (one time):
   ```powershell
   mkdir $env:USERPROFILE\keys -Force
   keytool -genkeypair -v -keystore $env:USERPROFILE\keys\bp-release.jks -alias bp -keyalg RSA -keysize 2048 -validity 10000
   ```
   `keytool` comes with JDK 17. It asks for a password and your name details.
2. Tell Gradle where it is. Edit `%USERPROFILE%\.gradle\gradle.properties` (create it if
   needed; it's outside the repo):
   ```properties
   BP_RELEASE_STORE_FILE=C:/Users/<you>/keys/bp-release.jks
   BP_RELEASE_STORE_PASSWORD=<store password>
   BP_RELEASE_KEY_ALIAS=bp
   BP_RELEASE_KEY_PASSWORD=<key password>
   ```
   Use forward slashes in the path. You can set the same names as environment variables
   instead.

`plugins/withReleaseSigning.js` adds this to `android/app/build.gradle` every time
`expo prebuild` runs, so nothing in `android/` has to be edited by hand.

## 4. `.env` files

Each variant reads `.env.<variant>` from the repo root when it's built:

```
API_URL=https://<id>.execute-api.ap-south-1.amazonaws.com
APP_KEY=<the variant's plain key>
```

The **backend** scripts write these files, so don't create them by hand:
- `setup-secrets.mjs --frontend-dir <path to this repo>` writes `APP_KEY` to both files;
- `write-api-url.mjs --frontend-dir <path to this repo>` writes `API_URL` after deploying.

Both files are git-ignored. `.env.example` shows the key names. **The key is built into the
APK.** If a phone is lost, rotate that variant's key in the backend
(`setup-secrets --rotate entry|viewer`), then rebuild and reinstall that APK.

## 5. Build

```powershell
npm run build:entry     # -> dist-apk\bp-entry-release.apk
npm run build:viewer    # -> dist-apk\bp-viewer-release.apk
```

Each command:
1. checks that `.env.<variant>`, the keystore setting, `ANDROID_HOME` and (for the viewer)
   `google-services.json` exist, without reading any secrets;
2. runs `expo prebuild --clean -p android`, which regenerates `android/` for that variant;
3. runs `gradlew assembleRelease`;
4. copies the APK to `dist-apk/` and prints its path.

Build one variant at a time, because both use the same `android/` folder. The first build
downloads Gradle and dependencies and can take 10–20 minutes.

## 6. Install

- USB: turn on Developer options and USB debugging on the phone, then run
  `adb install -r dist-apk\bp-entry-release.apk`.
- Or copy the APK to the phone, open it, and allow **Install unknown apps** for the file
  manager when asked.

Then follow [PHONE-SETUP.md](PHONE-SETUP.md).

## 7. Development builds (optional)

```powershell
npm run android:entry      # builds a debug app on a connected phone or emulator
npm run start:entry        # Metro for the installed development build
```

Expo Go isn't supported, because the apps use native modules.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `Build stopped: .env.<variant> is missing` | Run the backend `setup-secrets` and `write-api-url` scripts with `--frontend-dir`. |
| `google-services.json is missing` | Step 2. |
| `No matching client found for package name` | The viewer package and the Firebase registration don't match (step 2). |
| `release keystore is not configured` / `signed APK not found` | Step 3; check the property names and the path. |
| `SDK location not found` | `ANDROID_HOME` isn't set ([TOOLING.md](TOOLING.md)). |
| `Unsupported class file major version` | Gradle is using the wrong JDK; point `JAVA_HOME` to JDK 17. |
| Filename or path too long | Turn on long paths, or move the repo to a short path ([TOOLING.md](TOOLING.md)). |
| App says "This app is not set up correctly" | The APK was built without a valid `API_URL`/`APP_KEY`, or the key was rotated. Rebuild after the backend scripts have run. |
