import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import type { DaySummary, MedicineStatus, Reading, SummaryResponse } from '../api/types';
import { formatDayLabel } from '../rules/ist';
import { ErrorView } from '../ui/components';
import { colors } from '../ui/theme';
import { MEDICINE_LABEL, readingLine, viewerError } from './format';

const MEDICINE_COLOR: Record<MedicineStatus, string> = {
  taken: colors.success,
  missed: colors.error,
  pending: colors.muted,
};

function SlotRow({ label, readings }: { label: string; readings: Reading[] }) {
  return (
    <View style={styles.slot}>
      <Text style={styles.slotLabel}>{label}</Text>
      <View style={styles.slotValues}>
        {readings.length === 0 ? (
          <Text style={styles.missing}>Missing</Text>
        ) : (
          readings.map((r) => (
            <Text key={r.id} style={styles.value}>
              {readingLine(r)}
            </Text>
          ))
        )}
      </View>
    </View>
  );
}

function DayCard({ title, day }: { title: string; day: DaySummary }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>
        {title} <Text style={styles.cardDate}>· {formatDayLabel(day.date)}</Text>
      </Text>
      <SlotRow label="Morning" readings={day.morning} />
      <SlotRow label="Night" readings={day.night} />
      <View style={styles.slot}>
        <Text style={styles.slotLabel}>Medicine</Text>
        <Text style={[styles.value, { color: MEDICINE_COLOR[day.medicine], fontWeight: '700' }]}>
          {MEDICINE_LABEL[day.medicine]}
        </Text>
      </View>
    </View>
  );
}

export default function HomeScreen() {
  const [data, setData] = useState<SummaryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const res = await api.getSummary();
    if (res.ok) {
      setData(res.data);
      setError(null);
    } else {
      setError(viewerError(res));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void load());
    return () => sub.remove();
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (loading) return <ActivityIndicator style={styles.loading} color={colors.viewer} size="large" />;

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.viewer]} />}
    >
      {error ? <ErrorView message={error} onRetry={onRefresh} color={colors.viewer} /> : null}
      {data ? (
        <>
          <DayCard title="Today" day={data.today} />
          <DayCard title="Yesterday" day={data.yesterday} />
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: 48 },
  container: { padding: 16, gap: 16 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 16,
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  cardTitle: { fontSize: 20, fontWeight: '700', color: colors.text },
  cardDate: { fontSize: 16, fontWeight: '400', color: colors.muted },
  slot: { flexDirection: 'row', gap: 12 },
  slotLabel: { width: 84, fontSize: 16, color: colors.muted },
  slotValues: { flex: 1, gap: 2 },
  value: { fontSize: 16, color: colors.text },
  missing: { fontSize: 16, color: colors.error, fontWeight: '700' },
});
