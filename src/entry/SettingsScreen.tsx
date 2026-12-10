import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { api, MESSAGES, type ApiFailure } from '../api';
import type { Pause } from '../api/types';
import { addDays, DATE_RE, formatClock, formatDMMM, istDate, parseClock } from '../rules/ist';
import { effectivePause, isValidPauseEnd } from '../rules/pause';
import { Button } from '../ui/components';
import { colors } from '../ui/theme';
import { replanReminders } from './notifications/reminders';
import { validateReminderTimes, type EntrySettings, type TextSize } from './settings';
import { loadCachedPause, loadSettings, saveCachedPause, saveSettings } from './storage';
import { useFontSize } from './textSize';

interface Props {
  onBack: () => void;
  onOpenSetup: () => void;
  onSettingsChanged: (s: EntrySettings) => void;
}

function failureText(res: ApiFailure, offline: string): string {
  if (res.kind === 'offline') return offline;
  if (res.kind === 'auth') return MESSAGES.setup;
  if (res.details.length) return res.details.map((d) => d.message).join('\n');
  return MESSAGES.server;
}

/** Local Date (for the picker) showing the given IST calendar date. */
function pickerDate(date: string): Date {
  const m = DATE_RE.exec(date)!;
  return new Date(+m[1], +m[2] - 1, +m[3], 12);
}

function fromPickerDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export default function SettingsScreen({ onBack, onOpenSetup, onSettingsChanged }: Props) {
  const fs = useFontSize();
  const [settings, setSettings] = useState<EntrySettings | null>(null);
  const [timeErrors, setTimeErrors] = useState<{ morning?: string; night?: string }>({});
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const today = istDate(new Date());
  const [pause, setPause] = useState<Pause | null>(null);
  const [endDate, setEndDate] = useState(addDays(today, 1));
  const [pauseMsg, setPauseMsg] = useState<{ text: string; error: boolean } | null>(null);
  const [pauseBusy, setPauseBusy] = useState(false);

  useEffect(() => {
    void (async () => {
      setSettings(await loadSettings());
      setPause(effectivePause(await loadCachedPause(), today));
      const res = await api.getPause();
      if (res.ok) {
        setPause(res.data.pause);
        await saveCachedPause(res.data.pause);
      }
    })();
  }, [today]);

  if (!settings) return null;

  const text = { fontSize: fs, color: colors.text };
  const heading = { fontSize: fs + 2, color: colors.text, fontWeight: '700' as const };

  const update = async (next: EntrySettings, replan: boolean) => {
    const errs = validateReminderTimes(next.morningTime, next.nightTime);
    setTimeErrors(errs);
    if (errs.morning || errs.night) return;
    setSettings(next);
    await saveSettings(next);
    onSettingsChanged(next);
    setSavedMsg('Saved');
    setTimeout(() => setSavedMsg(null), 2000);
    if (replan) await replanReminders().catch(() => undefined);
  };

  const pickTime = (key: 'morningTime' | 'nightTime') => {
    const min = parseClock(settings[key]) ?? 0;
    const value = new Date();
    value.setHours(Math.floor(min / 60), min % 60, 0, 0);
    DateTimePickerAndroid.open({
      value,
      mode: 'time',
      is24Hour: true,
      onChange: (event, date) => {
        if (event.type !== 'set' || !date) return;
        void update({ ...settings, [key]: formatClock(date.getHours() * 60 + date.getMinutes()) }, true);
      },
    });
  };

  const pickEndDate = () => {
    DateTimePickerAndroid.open({
      value: pickerDate(endDate),
      mode: 'date',
      minimumDate: pickerDate(addDays(today, 1)),
      onChange: (event, date) => {
        if (event.type === 'set' && date) setEndDate(fromPickerDate(date));
      },
    });
  };

  const startPause = async () => {
    setPauseMsg(null);
    if (!isValidPauseEnd(endDate, istDate(new Date()))) {
      setPauseMsg({ text: 'Please pick an end date after today.', error: true });
      return;
    }
    setPauseBusy(true);
    const res = await api.setPause({ endDate });
    setPauseBusy(false);
    if (!res.ok) {
      setPauseMsg({ text: failureText(res, 'Could not pause. Please check your internet and try again later.'), error: true });
      return;
    }
    setPause(res.data.pause);
    await saveCachedPause(res.data.pause);
    await replanReminders().catch(() => undefined);
    setPauseMsg({ text: 'BP readings paused.', error: false });
  };

  const resumePause = async () => {
    setPauseMsg(null);
    setPauseBusy(true);
    const res = await api.endPause();
    setPauseBusy(false);
    if (!res.ok) {
      setPauseMsg({ text: failureText(res, 'Could not resume. Please check your internet and try again later.'), error: true });
      return;
    }
    setPause(null);
    await saveCachedPause(null);
    await replanReminders().catch(() => undefined);
    setPauseMsg({ text: 'BP reminders are back on.', error: false });
  };

  const sizeOption = (value: TextSize, title: string) => (
    <Pressable
      key={value}
      onPress={() => void update({ ...settings, textSize: value }, false)}
      style={[styles.option, settings.textSize === value && styles.optionOn]}
      accessibilityRole="radio"
      accessibilityState={{ selected: settings.textSize === value }}
    >
      <Text style={[text, settings.textSize === value && styles.optionOnText]}>{title}</Text>
    </Pressable>
  );

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={onBack} accessibilityLabel="Back" hitSlop={12}>
          <Text style={{ fontSize: fs + 4, color: '#fff' }}>‹ Back</Text>
        </Pressable>
        <Text style={[styles.title, { fontSize: fs + 4 }]}>Settings</Text>
        <View style={{ width: 60 }} />
      </View>

      <View style={styles.section}>
        <Text style={heading}>Reminders</Text>
        <Pressable onPress={() => pickTime('morningTime')} style={styles.rowBox}>
          <Text style={text}>Morning reminder</Text>
          <Text style={[text, styles.value]}>{settings.morningTime}</Text>
        </Pressable>
        {timeErrors.morning ? <Text style={[styles.error, { fontSize: fs - 2 }]}>{timeErrors.morning}</Text> : null}
        <Pressable onPress={() => pickTime('nightTime')} style={styles.rowBox}>
          <Text style={text}>Night reminder</Text>
          <Text style={[text, styles.value]}>{settings.nightTime}</Text>
        </Pressable>
        {timeErrors.night ? <Text style={[styles.error, { fontSize: fs - 2 }]}>{timeErrors.night}</Text> : null}
      </View>

      <View style={styles.section}>
        <Text style={heading}>Text size</Text>
        <View style={styles.options}>
          {sizeOption('medium', 'Medium')}
          {sizeOption('large', 'Medium-large')}
        </View>
        {savedMsg ? <Text style={[styles.ok, { fontSize: fs - 2 }]}>{savedMsg}</Text> : null}
      </View>

      <View style={styles.section}>
        <Text style={heading}>Travel pause</Text>
        {pause ? (
          <>
            <Text style={text}>BP readings paused until {formatDMMM(pause.endDate)}.</Text>
            <Text style={[text, { color: colors.muted }]}>Medicine reminders continue.</Text>
            <Button label="Resume now" onPress={resumePause} busy={pauseBusy} fontSize={fs} />
          </>
        ) : (
          <>
            <Text style={[text, { color: colors.muted }]}>
              Stops BP reminders until the end date. Medicine reminders continue.
            </Text>
            <Pressable onPress={pickEndDate} style={styles.rowBox}>
              <Text style={text}>Back on</Text>
              <Text style={[text, styles.value]}>{formatDMMM(endDate)}</Text>
            </Pressable>
            <Button label="Pause" onPress={startPause} busy={pauseBusy} fontSize={fs} />
          </>
        )}
        {pauseMsg ? (
          <Text style={[{ fontSize: fs - 2 }, pauseMsg.error ? styles.error : styles.ok]}>{pauseMsg.text}</Text>
        ) : null}
      </View>

      <View style={styles.section}>
        <Text style={heading}>Phone setup</Text>
        <Button label="Check reminder permissions" onPress={onOpenSetup} variant="outline" fontSize={fs - 2} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingBottom: 32 },
  header: {
    backgroundColor: colors.entry,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { color: '#fff', fontWeight: '700' },
  section: { padding: 16, gap: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  rowBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 12,
    backgroundColor: colors.card,
  },
  value: { fontWeight: '700' },
  options: { flexDirection: 'row', gap: 10 },
  option: { flex: 1, borderWidth: 2, borderColor: colors.border, borderRadius: 10, padding: 12, alignItems: 'center' },
  optionOn: { borderColor: colors.entry, backgroundColor: colors.entry },
  optionOnText: { color: '#fff', fontWeight: '700' },
  error: { color: colors.error },
  ok: { color: colors.success },
});
