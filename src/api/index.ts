import { appConfig } from '../config';
import { createApiClient } from './client';

export const api = createApiClient({ apiUrl: appConfig.apiUrl, appKey: appConfig.appKey });
export * from './client';
export * from './types';
