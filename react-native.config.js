// Native autolinking per variant (read by `expo prebuild` and the Gradle build).
// The entry APK must not contain React Native Firebase at all.
const variant = process.env.APP_VARIANT === 'viewer' ? 'viewer' : 'entry';
const off = { platforms: { android: null, ios: null } };

module.exports = {
  dependencies:
    variant === 'entry'
      ? {
          '@react-native-firebase/app': off,
          '@react-native-firebase/messaging': off,
        }
      : {},
};
