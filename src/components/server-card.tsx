import {
import { AppIcon } from '@/components/app-icon';
import { StatusBadge, type StatusKind } from '@/components/status-badge';
import { colors, radii, spacing } from '@/theme/colors';
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';


export type ResourceNoteTone = 'muted' | 'warning' | 'error';

export interface ServerCardProps {
  name: string;
  description?: string | null;
  status: StatusKind;
  statusLabel?: string;
  allocation?: string | null;
  node?: string | null;
  cpu?: string | null;
  memory?: string | null;
  resourceNote?: string | null;
  resourceNoteTone?: ResourceNoteTone;
  onRetryResources?: () => void;
  retryLabel?: string;
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const resourceNoteColors: Record<ResourceNoteTone, string> = {
  muted: colors.textMuted,
  warning: colors.warning,
  error: colors.danger,
};

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text selectable style={styles.metricValue}>
        {value}
      </Text>
    </View>
  );
}

export function ServerCard({
  accessibilityHint = 'Opens server details',
  accessibilityLabel,
  allocation,
  cpu,
  description,
  disabled = false,
  memory,
  name,
  node,
  onPress,
  onRetryResources,
  resourceNote,
  resourceNoteTone = 'muted',
  retryLabel = 'Retry',
  status,
  statusLabel,
  style,
  testID,
}: ServerCardProps) {
  const visibleStatus =
    statusLabel ?? `${status.charAt(0).toUpperCase()}${status.slice(1)}`;
  const metadata = [allocation, node].filter(
    (value): value is string => Boolean(value),
  );
  const generatedAccessibilityLabel = [
    name,
    visibleStatus,
    allocation ? `Allocation ${allocation}` : null,
    cpu ? `CPU ${cpu}` : null,
    memory ? `Memory ${memory}` : null,
    resourceNote,
  ]
    .filter(Boolean)
    .join(', ');

  const handleRetry = (event: GestureResponderEvent) => {
    event.stopPropagation();
    onRetryResources?.();
  };

  return (
    <Pressable
      accessibilityHint={accessibilityHint}
      accessibilityLabel={accessibilityLabel ?? generatedAccessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.card,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
        style,
}}
// TODO: Complete implementation of src/components/server-card.tsx