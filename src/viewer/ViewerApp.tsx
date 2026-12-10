import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../ui/theme';
import { startPush } from './fcm';
import HomeScreen from './HomeScreen';
import ReadingsScreen from './ReadingsScreen';

type Screen = 'home' | 'readings';

export default function ViewerApp() {
  const [screen, setScreen] = useState<Screen>('home');

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    let cancelled = false;
    startPush(() => setScreen('home'))
      .then((u) => (cancelled ? u() : (unsubscribe = u)))
      .catch(() => undefined);
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  const tab = (id: Screen, label: string) => (
    <Pressable
      key={id}
      onPress={() => setScreen(id)}
      style={[styles.tab, screen === id && styles.tabOn]}
      accessibilityRole="tab"
      accessibilityState={{ selected: screen === id }}
    >
      <Text style={[styles.tabText, screen === id && styles.tabTextOn]}>{label}</Text>
    </Pressable>
  );

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
        <StatusBar style="dark" />
        <View style={styles.header}>
          <Text style={styles.title}>Mom's BP</Text>
        </View>
        <View style={styles.body}>{screen === 'home' ? <HomeScreen /> : <ReadingsScreen />}</View>
        <View style={styles.tabs}>
          {tab('home', 'Home')}
          {tab('readings', 'Readings')}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  header: { backgroundColor: colors.viewer, paddingHorizontal: 16, paddingVertical: 12 },
  title: { color: '#fff', fontSize: 20, fontWeight: '700' },
  body: { flex: 1 },
  tabs: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, backgroundColor: colors.card },
  tab: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  tabOn: { borderTopWidth: 3, borderTopColor: colors.viewer },
  tabText: { fontSize: 16, color: colors.muted },
  tabTextOn: { color: colors.viewer, fontWeight: '700' },
});
