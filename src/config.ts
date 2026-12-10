import Constants from 'expo-constants';

export interface AppConfig {
  variant: 'entry' | 'viewer';
  apiUrl: string;
  appKey: string;
}

const extra = (Constants.expoConfig?.extra ?? {}) as Partial<AppConfig>;

/** Values baked in at build time from .env.<variant> by app.config.ts. */
export const appConfig: AppConfig = {
  variant: extra.variant === 'viewer' ? 'viewer' : 'entry',
  apiUrl: extra.apiUrl ?? '',
  appKey: extra.appKey ?? '',
};
