import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { StatusBadge, type StatusKind } from '@/components/status-badge';
import { colors, radii, spacing } from '@/theme/colors';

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
      ]}
    >
      <View style={styles.mainRow}>
        <View style={styles.serverGlyph}>
          <AppIcon
            color={colors.primary}
            fallback="SRV"
            name="server.rack"
            size={22}
          />
        </View>
        <View style={styles.copy}>
          <View style={styles.header}>
            <Text numberOfLines={1} style={styles.name}>
              {name}
            </Text>
            <StatusBadge compact label={statusLabel} status={status} />
          </View>

          {description ? (
            <Text numberOfLines={1} style={styles.description}>
              {description}
            </Text>
          ) : null}

          {metadata.length > 0 ? (
            <Text numberOfLines={1} selectable style={styles.metadata}>
              {metadata.join('  •  ')}
            </Text>
          ) : null}
        </View>
      </View>

      {cpu || memory ? (
        <View style={styles.metrics}>
          {cpu ? <Metric label="CPU" value={cpu} /> : null}
          {memory ? <Metric label="Memory" value={memory} /> : null}
        </View>
      ) : null}

      <View style={styles.footer}>
        {resourceNote ? (
          <Text
            numberOfLines={2}
            selectable
            style={[
              styles.resourceNote,
              { color: resourceNoteColors[resourceNoteTone] },
            ]}
          >
            {resourceNote}
          </Text>
        ) : (
          <View style={styles.footerSpacer} />
        )}
        {resourceNote && onRetryResources ? (
          <Pressable
            accessibilityLabel={`${retryLabel} resource stats for ${name}`}
            accessibilityRole="button"
            hitSlop={spacing.sm}
            onPress={handleRetry}
            style={({ pressed }) => [
              styles.retry,
              pressed && styles.retryPressed,
            ]}
          >
            <Text style={styles.retryLabel}>{retryLabel}</Text>
          </Pressable>
        ) : null}
        <AppIcon
          color={colors.textMuted}
          fallback=">"
          name="chevron.right"
          size={13}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderCurve: 'continuous',
    borderRadius: radii.md,
    borderWidth: 1,
    gap: spacing.sm,
    minHeight: 116,
    padding: spacing.md,
  },
  description: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  disabled: {
    opacity: 0.55,
  },
  footer: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 24,
    paddingLeft: 52,
  },
  footerSpacer: {
    flex: 1,
  },
  header: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  copy: {
    flex: 1,
    gap: 5,
  },
  mainRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.md,
  },
  metadata: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },
  metric: {
    flex: 1,
    gap: spacing.xs,
  },
  metricLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  metricValue: {
    color: colors.text,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
  },
  metrics: {
    backgroundColor: colors.surfaceRaised,
    borderCurve: 'continuous',
    borderRadius: radii.sm,
    flexDirection: 'row',
    gap: spacing.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  name: {
    color: colors.text,
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 22,
  },
  serverGlyph: {
    alignItems: 'center',
    backgroundColor: '#62D6BE12',
    borderColor: '#62D6BE32',
    borderCurve: 'continuous',
    borderRadius: radii.sm,
    borderWidth: 1,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  pressed: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.borderStrong,
  },
  resourceNote: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  retry: {
    alignItems: 'center',
    borderRadius: 8,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.sm,
  },
  retryLabel: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '600',
  },
  retryPressed: {
    backgroundColor: colors.border,
  },
});
