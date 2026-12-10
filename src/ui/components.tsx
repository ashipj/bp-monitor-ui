import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { colors } from './theme';

interface ButtonProps {
  label: string;
  onPress: () => void;
  color?: string;
  variant?: 'solid' | 'outline';
  disabled?: boolean;
  busy?: boolean;
  fontSize?: number;
  style?: ViewStyle;
  accessibilityLabel?: string;
}

export function Button({
  label,
  onPress,
  color = colors.entry,
  variant = 'solid',
  disabled,
  busy,
  fontSize = 18,
  style,
  accessibilityLabel,
}: ButtonProps) {
  const solid = variant === 'solid';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        styles.button,
        { borderColor: color, backgroundColor: solid ? color : 'transparent' },
        (disabled || busy) && styles.disabled,
        pressed && styles.pressed,
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={solid ? '#fff' : color} />
      ) : (
        <Text style={[styles.buttonText, { color: solid ? '#fff' : color, fontSize }]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function ErrorView({ message, onRetry, color }: { message: string; onRetry: () => void; color?: string }) {
  return (
    <View style={styles.errorBox}>
      <Text style={styles.errorText}>{message}</Text>
      <Button label="Retry" onPress={onRetry} color={color} variant="outline" style={styles.retry} />
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 2,
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontWeight: '700' },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
  errorBox: { padding: 16, gap: 12, alignItems: 'center' },
  errorText: { color: colors.error, fontSize: 16, textAlign: 'center' },
  retry: { alignSelf: 'center', minWidth: 140 },
});
