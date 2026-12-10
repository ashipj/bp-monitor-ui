import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Pause } from '../api/types';
import { DEFAULT_SETTINGS, type EntrySettings } from './settings';

const KEYS = {
  settings: 'entry.settings.v1',
  pause: 'entry.pause.v1',
  setupDone: 'entry.setupDone.v1',
};

async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function loadSettings(): Promise<EntrySettings> {
  return { ...DEFAULT_SETTINGS, ...((await readJson<Partial<EntrySettings>>(KEYS.settings)) ?? {}) };
}

export async function saveSettings(settings: EntrySettings): Promise<void> {
  await AsyncStorage.setItem(KEYS.settings, JSON.stringify(settings));
}

/** Cached copy of the pause, so reminders can be planned offline. */
export async function loadCachedPause(): Promise<Pause | null> {
  return readJson<Pause>(KEYS.pause);
}

export async function saveCachedPause(pause: Pause | null): Promise<void> {
  if (pause) await AsyncStorage.setItem(KEYS.pause, JSON.stringify(pause));
  else await AsyncStorage.removeItem(KEYS.pause);
}

export async function isSetupDone(): Promise<boolean> {
  return (await AsyncStorage.getItem(KEYS.setupDone)) === '1';
}

export async function markSetupDone(): Promise<void> {
  await AsyncStorage.setItem(KEYS.setupDone, '1');
}
