import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { api, MESSAGES } from '../api';
import type { FieldError, Reading } from '../api/types';
import { formatClock, formatTime, istDate, istParts, makeIstDateTime } from '../rules/ist';
import { parseFormNumber, validateReading, type ReadingField } from '../rules/validation';
import { Button } from '../ui/components';
import { colors } from '../ui/theme';
import { clearMorningReminder, replanReminders } from './notifications/reminders';
import { useFontSize } from './textSize';

type Errors = Partial<Record<ReadingField, string>>;

const READING_FIELDS: ReadingField[] = ['systolic', 'diastolic', 'pulse', 'takenAt'];

function nowClock(): number {
  const p = istParts(new Date());
  return p.hour * 60 + p.minute;
}

function toErrors(details: FieldError[]): Errors {
  const out: Errors = {};
  for (const d of details) {
    if ((READING_FIELDS as string[]).includes(d.field)) out[d.field as ReadingField] ??= d.message;
  }
  return out;
}

export default function MainScreen({ onOpenSettings }: { onOpenSettings: () => void }) {
  const fs = useFontSize();
  const [systolic, setSystolic] = useState('');
  const [diastolic, setDiastolic] = useState('');
  const [pulse, setPulse] = useState('');
  const [timeMin, setTimeMin] = useState(nowClock); // IST minutes after midnight
  const timeTouched = useRef(false); // true once Mom picked a time herself
  const [errors, setErrors] = useState<Errors>({});
  const [banner, setBanner] = useState<{ text: string; kind: 'error' | 'success' } | null>(null);
  const [saving, setSaving] = useState(false);
  const [readings, setReadings] = useState<Reading[]>([]);
  const [listError, setListError] = useState<string | null>(null);
  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Loads today's list (R2) and re-plans reminders from it (or from [] when R2 fails). */
  const refresh = useCallback(async () => {
    const res = await api.getTodayReadings();
    if (res.ok) {
      setReadings(res.data.readings);
      setListError(null);
    } else {
      setListError(res.kind === 'offline' ? 'Could not load today\'s readings. Check your internet.' : res.message);
    }
    await replanReminders(res.ok ? res.data.readings : []).catch(() => undefined);
  }, []);

  // App opened / brought to the front: clear the morning reminder, refresh, re-plan.
  useEffect(() => {
    const onOpen = () => {
      void clearMorningReminder(istDate(new Date())).catch(() => undefined);
      if (!timeTouched.current) setTimeMin(nowClock());
      void refresh();
    };
    onOpen();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && onOpen());
    return () => sub.remove();
  }, [refresh]);

  useEffect(() => () => {
    if (savedTimer.current) clearTimeout(savedTimer.current);
  }, []);

  const pickTime = () => {
    const value = new Date();
    value.setHours(Math.floor(timeMin / 60), timeMin % 60, 0, 0);
    DateTimePickerAndroid.open({
      value,
      mode: 'time',
      is24Hour: true,
      onChange: (event, date) => {
        if (event.type !== 'set' || !date) return;
        const picked = date.getHours() * 60 + date.getMinutes();
        timeTouched.current = true;
        if (picked > nowClock()) {
          setErrors((e) => ({ ...e, takenAt: "The time can't be in the future." }));
          return;
        }
        setTimeMin(picked);
        setErrors((e) => ({ ...e, takenAt: undefined }));
      },
    });
  };

  const submit = async () => {
    setBanner(null);
    const now = new Date();
    const takenAt = makeIstDateTime(istDate(now), Math.floor(timeMin / 60), timeMin % 60);
    const body = {
      systolic: parseFormNumber(systolic),
      diastolic: parseFormNumber(diastolic),
      pulse: parseFormNumber(pulse) ?? null,
      takenAt,
    };
    const local = validateReading(body, now);
    if (local.length) {
      setErrors(toErrors(local));
      return;
    }
    setErrors({});
    setSaving(true);
    const res = await api.createReading({
      systolic: body.systolic as number,
      diastolic: body.diastolic as number,
      pulse: body.pulse,
      takenAt,
    });
    setSaving(false);

    if (res.ok) {
      setSystolic('');
      setDiastolic('');
      setPulse('');
      timeTouched.current = false;
      setTimeMin(nowClock());
      setBanner({ text: 'Saved', kind: 'success' });
      if (savedTimer.current) clearTimeout(savedTimer.current);
      savedTimer.current = setTimeout(() => setBanner(null), 2500);
      await refresh();
      return;
    }
    if (res.kind === 'validation') {
      setErrors(toErrors(res.details));
      return;
    }
    if (res.kind === 'offline') setBanner({ text: MESSAGES.entryOffline, kind: 'error' });
    else if (res.kind === 'auth') setBanner({ text: MESSAGES.setup, kind: 'error' });
    else setBanner({ text: MESSAGES.server, kind: 'error' });
  };

  const confirmDelete = (r: Reading) => {
    Alert.alert('Delete this reading?', `${r.systolic}/${r.diastolic} at ${formatTime(r.takenAt)}`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const res = await api.deleteReading(r.id);
          if (res.ok) {
            await refresh();
            return;
          }
          if (res.kind === 'not_found') {
            setBanner({ text: 'This reading could not be found. Only today\'s readings can be deleted.', kind: 'error' });
            await refresh();
          } else if (res.kind === 'offline') {
            setBanner({ text: 'Could not delete. Please check your internet and try again later.', kind: 'error' });
          } else if (res.kind === 'auth') {
            setBanner({ text: MESSAGES.setup, kind: 'error' });
          } else {
            setBanner({ text: MESSAGES.server, kind: 'error' });
          }
        },
      },
    ]);
  };

  const text = { fontSize: fs, color: colors.text };
  const label = { fontSize: fs, color: colors.text, fontWeight: '600' as const };
  const errorText = { fontSize: fs - 2, color: colors.error };

  const field = (
    title: string,
    value: string,
    onChange: (v: string) => void,
    error: string | undefined,
    extra?: TextInputProps,
  ) => (
    <View style={styles.field}>
      <Text style={label}>{title}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={3}
        style={[styles.input, { fontSize: fs + 6 }, error ? styles.inputError : null]}
        accessibilityLabel={title}
        {...extra}
      />
      {error ? <Text style={errorText}>{error}</Text> : null}
    </View>
  );

  const header = (
    <View>
      <View style={styles.header}>
        <Text style={[styles.title, { fontSize: fs + 6 }]}>Blood pressure</Text>
        <Pressable onPress={onOpenSettings} accessibilityLabel="Settings" hitSlop={12} style={styles.gear}>
          <Text style={{ fontSize: fs + 8, color: '#fff' }}>⚙</Text>
        </Pressable>
      </View>

      <View style={styles.form}>
        <View style={styles.row}>
          <View style={styles.half}>{field('Upper number', systolic, setSystolic, errors.systolic)}</View>
          <View style={styles.half}>{field('Lower number', diastolic, setDiastolic, errors.diastolic)}</View>
        </View>
        {field('Pulse (optional)', pulse, setPulse, errors.pulse)}

        <View style={styles.field}>
          <Text style={label}>Time</Text>
          <Pressable onPress={pickTime} style={[styles.input, styles.timeBox, errors.takenAt ? styles.inputError : null]} accessibilityLabel="Time">
            <Text style={{ fontSize: fs + 6, color: colors.text }}>{formatClock(timeMin)}</Text>
            <Text style={{ fontSize: fs - 2, color: colors.muted }}>Change</Text>
          </Pressable>
          {errors.takenAt ? <Text style={errorText}>{errors.takenAt}</Text> : null}
        </View>

        <Button label="Submit" onPress={submit} busy={saving} fontSize={fs + 4} style={styles.submit} />

        {banner ? (
          <Text
            style={[styles.banner, { fontSize: fs, color: banner.kind === 'success' ? colors.success : colors.error }]}
            accessibilityLiveRegion="polite"
          >
            {banner.text}
          </Text>
        ) : null}
      </View>

      <Text style={[label, styles.listTitle]}>Today's readings</Text>
      {listError ? <Text style={[errorText, styles.pad]}>{listError}</Text> : null}
    </View>
  );

  return (
    <FlatList
      data={readings}
      keyExtractor={(r) => r.id}
      ListHeaderComponent={header}
      keyboardShouldPersistTaps="handled"
      ListEmptyComponent={!listError ? <Text style={[text, styles.pad, { color: colors.muted }]}>No readings yet today.</Text> : undefined}
      renderItem={({ item }) => (
        <View style={styles.readingRow}>
          <Text style={[text, styles.readingText]}>
            {formatTime(item.takenAt)}   {item.systolic}/{item.diastolic}
            {item.pulse !== null ? `   pulse ${item.pulse}` : ''}
          </Text>
          <Button label="Delete" onPress={() => confirmDelete(item)} variant="outline" color={colors.danger} fontSize={fs - 2} />
        </View>
      )}
      contentContainerStyle={styles.list}
    />
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: 32 },
  header: {
    backgroundColor: colors.entry,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { color: '#fff', fontWeight: '700' },
  gear: { padding: 4 },
  form: { padding: 16, gap: 12 },
  row: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
  field: { gap: 6 },
  input: {
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.card,
    color: colors.text,
  },
  inputError: { borderColor: colors.error },
  timeBox: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  submit: { minHeight: 64, marginTop: 8 },
  banner: { textAlign: 'center', fontWeight: '700' },
  listTitle: { paddingHorizontal: 16, paddingTop: 8 },
  pad: { paddingHorizontal: 16, paddingVertical: 8 },
  readingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    gap: 12,
  },
  readingText: { flex: 1 },
});
