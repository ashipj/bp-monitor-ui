// Expo config plugin: wires a local release keystore into android/app/build.gradle,
// so it survives `expo prebuild --clean`. Values come from Gradle properties
// (~/.gradle/gradle.properties, never committed) or environment variables:
//   BP_RELEASE_STORE_FILE, BP_RELEASE_STORE_PASSWORD, BP_RELEASE_KEY_ALIAS, BP_RELEASE_KEY_PASSWORD
// If not configured, the release APK is left unsigned and scripts/build-apk.mjs stops with a hint.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = 'BP_RELEASE_STORE_FILE';

const SIGNING_BLOCK = `
        release {
            def bpProp = { String name -> project.findProperty(name) ?: System.getenv(name) }
            if (bpProp('BP_RELEASE_STORE_FILE')) {
                storeFile file(bpProp('BP_RELEASE_STORE_FILE'))
                storePassword bpProp('BP_RELEASE_STORE_PASSWORD')
                keyAlias bpProp('BP_RELEASE_KEY_ALIAS')
                keyPassword bpProp('BP_RELEASE_KEY_PASSWORD')
            }
        }`;

function applySigning(src) {
  if (src.includes(MARKER)) return src;

  // 1. In buildTypes.release, use the release signing config (only when configured).
  const bt = src.indexOf('buildTypes {');
  const rel = bt >= 0 ? src.indexOf('release {', bt) : -1;
  const sc = rel >= 0 ? src.indexOf('signingConfig signingConfigs.debug', rel) : -1;
  if (sc < 0) throw new Error('withReleaseSigning: could not find buildTypes.release signingConfig');
  src =
    src.slice(0, sc) +
    "signingConfig (project.findProperty('BP_RELEASE_STORE_FILE') ?: System.getenv('BP_RELEASE_STORE_FILE')) ? signingConfigs.release : null" +
    src.slice(sc + 'signingConfig signingConfigs.debug'.length);

  // 2. Add signingConfigs.release.
  const scBlock = src.indexOf('signingConfigs {');
  if (scBlock < 0) throw new Error('withReleaseSigning: could not find signingConfigs block');
  const insertAt = scBlock + 'signingConfigs {'.length;
  return src.slice(0, insertAt) + SIGNING_BLOCK + src.slice(insertAt);
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') {
      throw new Error('withReleaseSigning: expected a Groovy build.gradle');
    }
    cfg.modResults.contents = applySigning(cfg.modResults.contents);
    return cfg;
  });
};
module.exports.applySigning = applySigning;
