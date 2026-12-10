// Builds a signed release APK for one variant. Use the npm scripts:
//   npm run build:entry   |   npm run build:viewer
// Steps: expo prebuild --clean -p android  ->  gradlew assembleRelease  ->  dist-apk/bp-<variant>-release.apk
// Never prints secrets: it checks only whether files / settings exist.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const variant = process.env.APP_VARIANT;
const isWin = process.platform === 'win32';

function fail(msg) {
  console.error(`\nBuild stopped: ${msg}\nSee docs/BUILD.md.`);
  process.exit(1);
}

function run(cmd, args, cwd) {
  console.log(`\n> ${cmd} ${args.join(' ')}`);
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: isWin, env: process.env });
  if (r.status !== 0) fail(`"${cmd} ${args.join(' ')}" failed (exit ${r.status ?? r.signal}).`);
}

/** True if a Gradle property is defined in ~/.gradle/gradle.properties (checks the key name only). */
function gradlePropertyDefined(name) {
  const file = path.join(process.env.GRADLE_USER_HOME ?? path.join(os.homedir(), '.gradle'), 'gradle.properties');
  if (!fs.existsSync(file)) return false;
  return fs
    .readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .some((line) => line.trim().startsWith(`${name}=`) && line.trim().length > name.length + 1);
}

if (variant !== 'entry' && variant !== 'viewer') fail('APP_VARIANT must be "entry" or "viewer". Use npm run build:<variant>.');

// Pre-flight checks (existence only).
if (!fs.existsSync(path.join(root, `.env.${variant}`))) {
  fail(`.env.${variant} is missing. Run the backend setup-secrets and write-api-url scripts.`);
}
if (variant === 'viewer' && !fs.existsSync(path.join(root, 'google-services.json'))) {
  fail('google-services.json is missing from the repo root (download it from Firebase).');
}
const keystoreConfigured =
  Boolean(process.env.BP_RELEASE_STORE_FILE) || gradlePropertyDefined('BP_RELEASE_STORE_FILE');
if (!keystoreConfigured) fail('release keystore is not configured (BP_RELEASE_STORE_FILE).');
if (!process.env.ANDROID_HOME && !process.env.ANDROID_SDK_ROOT) fail('ANDROID_HOME is not set.');

run('npx', ['expo', 'prebuild', '--clean', '-p', 'android', '--no-install'], root);

const androidDir = path.join(root, 'android');
run(isWin ? 'gradlew.bat' : './gradlew', ['assembleRelease'], androidDir);

const apk = path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
if (!fs.existsSync(apk)) fail('signed APK not found (was the keystore configured correctly?).');

const outDir = path.join(root, 'dist-apk');
fs.mkdirSync(outDir, { recursive: true });
const out = path.join(outDir, `bp-${variant}-release.apk`);
fs.copyFileSync(apk, out);
console.log(`\nAPK ready: ${out}`);
