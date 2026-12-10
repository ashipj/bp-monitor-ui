import { useCallback, useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StyleSheet } from 'react-native';
import { colors } from '../ui/theme';
import MainScreen from './MainScreen';
import SettingsScreen from './SettingsScreen';
import SetupScreen from './SetupScreen';
import { subscribeForegroundEvents, ensureReminderChannel } from './notifications/reminders';
import { DEFAULT_SETTINGS, FONT_SIZE, type EntrySettings } from './settings';
import { isSetupDone, loadSettings } from './storage';
import { FontSizeContext } from './textSize';

type Screen = 'main' | 'settings' | 'setup';

export default function EntryApp() {
  const [settings, setSettings] = useState<EntrySettings>(DEFAULT_SETTINGS);
  const [screen, setScreen] = useState<Screen>('main');

  useEffect(() => {
    void (async () => {
      setSettings(await loadSettings());
      await ensureReminderChannel().catch(() => undefined);
      if (!(await isSetupDone())) setScreen('setup');
    })();
    return subscribeForegroundEvents();
  }, []);

  const onSettingsChanged = useCallback((s: EntrySettings) => setSettings(s), []);

  return (
    <SafeAreaProvider>
      <FontSizeContext.Provider value={FONT_SIZE[settings.textSize]}>
        <SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
          <StatusBar style="dark" />
          {screen === 'main' && <MainScreen onOpenSettings={() => setScreen('settings')} />}
          {screen === 'settings' && (
            <SettingsScreen
              onBack={() => setScreen('main')}
              onOpenSetup={() => setScreen('setup')}
              onSettingsChanged={onSettingsChanged}
            />
          )}
          {screen === 'setup' && <SetupScreen onDone={() => setScreen('main')} />}
        </SafeAreaView>
      </FontSizeContext.Provider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
});
