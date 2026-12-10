import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../ui/components';
import { colors } from '../ui/theme';
import {
  getSetupStatus,
  openAlarmSettings,
  openBatterySettings,
  openNotificationSettings,
  openPowerManagerSettings,
  replanReminders,
  requestNotificationPermission,
  type ReminderSetupStatus,
} from './notifications/reminders';
import { stepsForBrand } from './phoneBrand';
import { markSetupDone } from './storage';
import { useFontSize } from './textSize';

/**
 * First-run guide: notification permission, exact alarms, then battery optimisation
 * with brand-specific steps. Also reachable from Settings.
 */
export default function SetupScreen({ onDone }: { onDone: () => void }) {
  const fs = useFontSize();
  const [status, setStatus] = useState<ReminderSetupStatus | null>(null);
  const constants = Platform.constants as { Manufacturer?: string; Brand?: string };
  const brand = stepsForBrand(constants.Manufacturer ?? constants.Brand);

  const check = useCallback(async () => {
    try {
      setStatus(await getSetupStatus());
    } catch {
      setStatus(null);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      await requestNotificationPermission().catch(() => undefined);
      await check();
    })();
    // Re-check when returning from a system settings screen.
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void check());
    return () => sub.remove();
  }, [check]);

  const finish = async () => {
    await markSetupDone();
    await replanReminders().catch(() => undefined);
    onDone();
  };

  const text = { fontSize: fs, color: colors.text };
  const heading = { fontSize: fs + 2, color: colors.text, fontWeight: '700' as const };
  const state = (ok: boolean | undefined) => (
    <Text style={{ fontSize: fs, fontWeight: '700', color: ok ? colors.success : colors.error }}>
      {ok ? '✓ Done' : '✗ Needed'}
    </Text>
  );

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <Text style={[styles.title, { fontSize: fs + 4 }]}>Set up reminders</Text>
      </View>

      <View style={styles.section}>
        <View style={styles.row}>
          <Text style={heading}>1. Allow notifications</Text>
          {state(status?.notificationsAllowed)}
        </View>
        {!status?.notificationsAllowed && (
          <Button label="Open notification settings" onPress={() => void openNotificationSettings()} variant="outline" fontSize={fs - 2} />
        )}
      </View>

      <View style={styles.section}>
        <View style={styles.row}>
          <Text style={heading}>2. Allow alarms</Text>
          {state(status?.exactAlarmsAllowed)}
        </View>
        <Text style={text}>Lets reminders ring exactly on time.</Text>
        {!status?.exactAlarmsAllowed && (
          <Button label="Open alarm settings" onPress={() => void openAlarmSettings()} variant="outline" fontSize={fs - 2} />
        )}
      </View>

      <View style={styles.section}>
        <View style={styles.row}>
          <Text style={heading}>3. Battery</Text>
          {state(status ? !status.batteryOptimised : false)}
        </View>
        <Text style={text}>So the phone does not stop reminders. Steps for {brand.brand}:</Text>
        {brand.steps.map((s, i) => (
          <Text key={i} style={text}>
            {i + 1}. {s}
          </Text>
        ))}
        {status?.batteryOptimised && (
          <Button label="Open battery settings" onPress={() => void openBatterySettings()} variant="outline" fontSize={fs - 2} />
        )}
        {status?.hasPowerManager && (
          <Button label="Open phone's power manager" onPress={() => void openPowerManagerSettings()} variant="outline" fontSize={fs - 2} />
        )}
      </View>

      <View style={styles.section}>
        <Button label="Done" onPress={finish} fontSize={fs + 2} style={styles.done} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingBottom: 32 },
  header: { backgroundColor: colors.entry, paddingHorizontal: 16, paddingVertical: 14 },
  title: { color: '#fff', fontWeight: '700' },
  section: { padding: 16, gap: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  done: { minHeight: 60 },
});
