# Tooling: what's needed and what's missing

Checked on the development PC on 2026-11-30.

| Tool | Needed for | Status on this PC | Action |
|---|---|---|---|
| Node.js (LTS) + npm | everything | v26.12.1 / npm 11.20 installed | None |
| JDK 17 | building APKs (Gradle) | **Missing** (`java` not on PATH) | Install it (step 1) |
| Android SDK (platform, build-tools, platform-tools) | building APKs | **Missing** (`ANDROID_HOME` not set) | Install it (step 2) |
| `adb` | installing over USB (optional) | **Missing** | Comes with the SDK platform-tools (step 2) |
| Release keystore | signing APKs | Not created yet | See [BUILD.md](BUILD.md#3-release-keystore) |
| `google-services.json` | viewer build | Not in the repo yet | See [BUILD.md](BUILD.md#2-firebase-viewer-only) |
| `.env.entry`, `.env.viewer` | both builds | Not created yet | Written by the backend scripts ([BUILD.md](BUILD.md#4-env-files)) |

`npm install`, `npm run typecheck` and `npm test` work **without** any of the missing items.

## 1. Install JDK 17

1. Download **Eclipse Temurin 17 (LTS)** for Windows x64 (`.msi`) from adoptium.net.
2. In the installer, turn on **Set JAVA_HOME variable** and **Add to PATH**.
3. Open a **new** PowerShell and check:
   ```powershell
   java -version      # should say 17.x
   $env:JAVA_HOME
   ```

## 2. Install the Android SDK

The easiest way is Android Studio. You only need its SDK Manager.

1. Install **Android Studio** (developer.android.com/studio) and open it once. The setup
   wizard installs the SDK to `%LOCALAPPDATA%\Android\Sdk`.
2. In Android Studio, open **More Actions > SDK Manager**:
   - **SDK Platforms:** the newest Android version.
   - **SDK Tools:** Android SDK Build-Tools, Android SDK Platform-Tools, Android SDK
     Command-line Tools. The first Gradle build downloads any other version it needs.
3. Set the environment variables (PowerShell, current user), then open a new terminal:
   ```powershell
   [Environment]::SetEnvironmentVariable('ANDROID_HOME', "$env:LOCALAPPDATA\Android\Sdk", 'User')
   $p = [Environment]::GetEnvironmentVariable('Path', 'User')
   [Environment]::SetEnvironmentVariable('Path', "$p;$env:LOCALAPPDATA\Android\Sdk\platform-tools", 'User')
   ```
4. Check:
   ```powershell
   $env:ANDROID_HOME
   adb version
   ```

Android Studio also comes with its own Java runtime, but this project uses JDK 17 (step 1).
Make sure `JAVA_HOME` points to JDK 17.

## 3. Windows tips

- **Long paths:** React Native builds can go over the old 260-character path limit. Turn on
  long paths once, in an administrator PowerShell, and restart:
  ```powershell
  New-ItemProperty -Path 'HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem' -Name LongPathsEnabled -Value 1 -PropertyType DWORD -Force
  ```
  Or keep the repo at a short path, for example `C:\src\bp-monitor-ui`.
- **Antivirus:** excluding the repo folder and `%USERPROFILE%\.gradle` from real-time
  scanning makes builds much faster.

## 4. Verify everything

```powershell
node -v; java -version; $env:ANDROID_HOME; adb version
Test-Path .env.entry; Test-Path .env.viewer; Test-Path google-services.json
```

Then ask Claude Code to run the `build-apk` skill. It repeats these checks without
reading any secrets.
