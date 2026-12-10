import type { ConfigContext, ExpoConfig } from 'expo/config';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

type Variant = 'entry' | 'viewer';

/**
 * Per-variant identity. The viewer `package` MUST match the Android package
 * registered in Firebase (see docs/BUILD.md). Change it here only.
 */
const VARIANTS: Record<Variant, { name: string; slug: string; package: string; color: string }> = {
  entry: { name: 'BP Entry', slug: 'bp-entry', package: 'com.bpmonitor.bpentry', color: '#0F766E' },
  viewer: { name: "Mom's BP", slug: 'bp-viewer', package: 'com.bpmonitor.bpviewer', color: '#4338CA' },
};

function readVariant(): Variant {
  const v = process.env.APP_VARIANT;
  if (v === 'entry' || v === 'viewer') return v;
  if (v) throw new Error(`APP_VARIANT must be "entry" or "viewer", got "${v}"`);
  // Unset: tooling such as `expo install` only. The npm start/build scripts always set it.
  return 'entry';
}

/** Parses .env.<variant> without printing anything. Missing file -> empty values. */
function readEnv(variant: Variant): { API_URL: string; APP_KEY: string } {
  const file = path.resolve(__dirname, `.env.${variant}`);
  const parsed = fs.existsSync(file) ? dotenv.parse(fs.readFileSync(file)) : {};
  return { API_URL: (parsed.API_URL ?? '').replace(/\/+$/, ''), APP_KEY: parsed.APP_KEY ?? '' };
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const variant = readVariant();
  const v = VARIANTS[variant];
  const env = readEnv(variant);
  const icons = `./assets/icons/${variant}`;

  const plugins: ExpoConfig['plugins'] = [
    'react-native-notify-kit',
    '@react-native-community/datetimepicker',
    'expo-status-bar',
    ['expo-build-properties', { android: {} }],
    './plugins/withReleaseSigning',
  ];
  if (variant === 'viewer') {
    plugins.push('@react-native-firebase/app', '@react-native-firebase/messaging');
  }

  return {
    ...config,
    name: v.name,
    slug: v.slug,
    version: '1.0.0',
    orientation: 'portrait',
    icon: `${icons}/icon.png`,
    platforms: ['android'],
    android: {
      package: v.package,
      versionCode: 1,
      adaptiveIcon: {
        foregroundImage: `${icons}/adaptive-foreground.png`,
        backgroundColor: v.color,
      },
      // Sideloaded entry app: USE_EXACT_ALARM is granted automatically on Android 13+,
      // so reminders fire on time without a settings trip.
      permissions:
        variant === 'entry'
          ? ['android.permission.USE_EXACT_ALARM', 'android.permission.SCHEDULE_EXACT_ALARM']
          : [],
      // Not needed by either app (Expo adds them by default).
      blockedPermissions: [
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
        'android.permission.SYSTEM_ALERT_WINDOW',
      ],
      ...(variant === 'viewer' ? { googleServicesFile: './google-services.json' } : {}),
    },
    plugins,
    extra: {
      variant,
      apiUrl: env.API_URL,
      appKey: env.APP_KEY,
    },
  };
};
