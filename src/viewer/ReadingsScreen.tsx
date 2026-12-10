import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { LineChart } from 'react-native-gifted-charts';
import { api } from '../api';
import type { MedicineRangeResponse, Reading } from '../api/types';
import { aggregate, roundPoint, type ChartMode } from '../rules/aggregation';
import { addDays, DATE_RE, daysInclusive, formatDayLabel, formatDMMM, formatTime, istDate } from '../rules/ist';
import { ErrorView } from '../ui/components';
import { colors } from '../ui/theme';
import { MEDICINE_LABEL, viewerError } from './format';

type Tab = 'table' | 'chart' | 'medicines';
const MAX_RANGE_DAYS = 366;

const MODES: { id: ChartMode; label: string }[] = [
  { id: 'morning', label: 'Morning' },
  { id: 'noon', label: 'Noon' },
  { id: 'night', label: 'Night' },
  { id: 'daily', label: 'Daily average' },
];

function pickerDate(date: string): Date {
  const m = DATE_RE.exec(date)!;
  return new Date(+m[1], +m[2] - 1, +m[3], 12);
}

function fromPickerDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function Segmented<T extends string>({
  items,
  value,
  onChange,
}: {
  items: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.segmented}>
      {items.map((it) => (
        <Pressable
          key={it.id}
          onPress={() => onChange(it.id)}
          style={[styles.segment, value === it.id && styles.segmentOn]}
          accessibilityRole="tab"
          accessibilityState={{ selected: value === it.id }}
        >
          <Text style={[styles.segmentText, value === it.id && styles.segmentTextOn]}>{it.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export default function ReadingsScreen() {
  const today = istDate(new Date());
  const [from, setFrom] = useState(addDays(today, -6)); // last 7 days, today included
  const [to, setTo] = useState(today);
  const [tab, setTab] = useState<Tab>('table');
  const [mode, setMode] = useState<ChartMode>('daily');
  const [readings, setReadings] = useState<Reading[]>([]);
  const [medicine, setMedicine] = useState<MedicineRangeResponse['days']>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { width } = useWindowDimensions();

  const rangeError =
    from > to
      ? 'The start date must be on or before the end date.'
      : daysInclusive(from, to) > MAX_RANGE_DAYS
        ? `Please pick at most ${MAX_RANGE_DAYS} days.`
        : null;

  const load = useCallback(async () => {
    if (rangeError) return;
    setLoading(true);
    const [r, m] = await Promise.all([api.getReadings(from, to), api.getMedicine(from, to)]);
    if (r.ok && m.ok) {
      setReadings(r.data.readings);
      setMedicine(m.data.days);
      setError(null);
    } else {
      setError(viewerError(!r.ok ? r : (m as Extract<typeof m, { ok: false }>)));
    }
    setLoading(false);
  }, [from, to, rangeError]);

  useEffect(() => {
    void load();
  }, [load]);

  const pick = (which: 'from' | 'to') => {
    DateTimePickerAndroid.open({
      value: pickerDate(which === 'from' ? from : to),
      mode: 'date',
      maximumDate: pickerDate(today),
      onChange: (event, date) => {
        if (event.type !== 'set' || !date) return;
        (which === 'from' ? setFrom : setTo)(fromPickerDate(date));
      },
    });
  };

  const points = useMemo(() => aggregate(readings, from, to, mode).map(roundPoint), [readings, from, to, mode]);

  const chart = useMemo(() => {
    const n = points.length;
    const labelEvery = Math.max(1, Math.ceil(n / 7));
    const toItems = (key: 'systolic' | 'diastolic' | 'pulse') =>
      points.map((p, i) => ({
        // Missing values (undefined) are drawn as gaps (interpolateMissingValues = false).
        value: p[key] ?? undefined,
        label: i % labelEvery === 0 ? `${+p.date.slice(8)}/${+p.date.slice(5, 7)}` : '',
      }));
    return {
      systolic: toItems('systolic'),
      diastolic: toItems('diastolic'),
      pulse: toItems('pulse'),
      spacing: Math.max(14, Math.floor((width - 90) / Math.max(1, n - 1))),
    };
  }, [points, width]);

  const header = (
    <View style={styles.controls}>
      <View style={styles.range}>
        <Pressable onPress={() => pick('from')} style={styles.dateBox}>
          <Text style={styles.dateLabel}>From</Text>
          <Text style={styles.dateValue}>{formatDMMM(from)}</Text>
        </Pressable>
        <Pressable onPress={() => pick('to')} style={styles.dateBox}>
          <Text style={styles.dateLabel}>To</Text>
          <Text style={styles.dateValue}>{formatDMMM(to)}</Text>
        </Pressable>
      </View>
      {rangeError ? <Text style={styles.error}>{rangeError}</Text> : null}
      <Segmented
        items={[
          { id: 'table' as Tab, label: 'Table' },
          { id: 'chart' as Tab, label: 'Chart' },
          { id: 'medicines' as Tab, label: 'Medicines' },
        ]}
        value={tab}
        onChange={setTab}
      />
    </View>
  );

  let content: React.ReactNode;
  if (rangeError) content = null;
  else if (loading) content = <ActivityIndicator style={styles.loading} color={colors.viewer} size="large" />;
  else if (error) content = <ErrorView message={error} onRetry={load} color={colors.viewer} />;
  else if (tab === 'table') {
    content = (
      <FlatList
        data={readings}
        keyExtractor={(r) => r.id}
        ListHeaderComponent={
          <View style={[styles.tr, styles.th]}>
            <Text style={[styles.td, styles.colDate, styles.thText]}>Date and time</Text>
            <Text style={[styles.td, styles.colBp, styles.thText]}>BP</Text>
            <Text style={[styles.td, styles.colPulse, styles.thText]}>Pulse</Text>
          </View>
        }
        ListEmptyComponent={<Text style={styles.empty}>No readings in this range.</Text>}
        renderItem={({ item }) => (
          <View style={styles.tr}>
            <Text style={[styles.td, styles.colDate]}>
              {formatDayLabel(item.date)}, {formatTime(item.takenAt)}
            </Text>
            <Text style={[styles.td, styles.colBp]}>
              {item.systolic}/{item.diastolic}
            </Text>
            <Text style={[styles.td, styles.colPulse]}>{item.pulse ?? '–'}</Text>
          </View>
        )}
      />
    );
  } else if (tab === 'chart') {
    content = (
      <ScrollView contentContainerStyle={styles.chartWrap}>
        <Segmented items={MODES} value={mode} onChange={setMode} />
        <View style={styles.legend}>
          <Text style={[styles.legendItem, { color: colors.systolic }]}>● Systolic</Text>
          <Text style={[styles.legendItem, { color: colors.diastolic }]}>● Diastolic</Text>
          <Text style={[styles.legendItem, { color: colors.pulse }]}>● Pulse</Text>
        </View>
        <LineChart
          data={chart.systolic}
          data2={chart.diastolic}
          data3={chart.pulse}
          color1={colors.systolic}
          color2={colors.diastolic}
          color3={colors.pulse}
          dataPointsColor1={colors.systolic}
          dataPointsColor2={colors.diastolic}
          dataPointsColor3={colors.pulse}
          interpolateMissingValues={false}
          showDataPointsForMissingValues={false}
          maxValue={260}
          noOfSections={13}
          stepValue={20}
          spacing={chart.spacing}
          initialSpacing={12}
          endSpacing={12}
          thickness={2}
          height={280}
          width={width - 80}
          xAxisLabelTextStyle={styles.axisLabel}
          yAxisTextStyle={styles.axisLabel}
          rulesColor={colors.border}
        />
        {points.every((p) => p.systolic === null) ? <Text style={styles.empty}>No readings for this view.</Text> : null}
      </ScrollView>
    );
  } else {
    content = (
      <FlatList
        data={medicine}
        keyExtractor={(d) => d.date}
        ListEmptyComponent={<Text style={styles.empty}>No dates in this range.</Text>}
        renderItem={({ item }) => (
          <View style={styles.tr}>
            <Text style={[styles.td, { flex: 1 }]}>{formatDayLabel(item.date)}</Text>
            <Text
              style={[
                styles.td,
                styles.medStatus,
                { color: item.status === 'taken' ? colors.success : item.status === 'missed' ? colors.error : colors.muted },
              ]}
            >
              {MEDICINE_LABEL[item.status]}
            </Text>
          </View>
        )}
      />
    );
  }

  return (
    <View style={styles.root}>
      {header}
      <View style={styles.content}>{content}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  controls: { padding: 12, gap: 10, backgroundColor: colors.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  range: { flexDirection: 'row', gap: 10 },
  dateBox: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 10 },
  dateLabel: { fontSize: 12, color: colors.muted },
  dateValue: { fontSize: 16, color: colors.text, fontWeight: '600' },
  error: { color: colors.error, fontSize: 14 },
  segmented: { flexDirection: 'row', borderWidth: 1, borderColor: colors.viewer, borderRadius: 8, overflow: 'hidden' },
  segment: { flex: 1, paddingVertical: 8, alignItems: 'center' },
  segmentOn: { backgroundColor: colors.viewer },
  segmentText: { color: colors.viewer, fontSize: 14 },
  segmentTextOn: { color: '#fff', fontWeight: '700' },
  content: { flex: 1 },
  loading: { marginTop: 48 },
  tr: { flexDirection: 'row', paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  th: { backgroundColor: colors.background },
  thText: { fontWeight: '700', color: colors.muted },
  td: { fontSize: 15, color: colors.text },
  colDate: { flex: 3 },
  colBp: { flex: 2, textAlign: 'center' },
  colPulse: { flex: 1, textAlign: 'right' },
  medStatus: { fontWeight: '700' },
  empty: { padding: 16, color: colors.muted, textAlign: 'center' },
  chartWrap: { padding: 12, gap: 12 },
  legend: { flexDirection: 'row', gap: 16, justifyContent: 'center' },
  legendItem: { fontSize: 14, fontWeight: '600' },
  axisLabel: { fontSize: 10, color: colors.muted },
});
