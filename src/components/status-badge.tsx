import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, radii, spacing } from '@/theme/colors';

export type StatusKind =
  | 'running'
  | 'starting'
  | 'stopping'
  | 'offline'
  | 'error'
  | 'info'
  | 'unknown';

export interface StatusBadgeProps {
  status: StatusKind;
  label?: string;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

const defaultLabels: Record<StatusKind, string> = {
  running: 'Running',
  starting: 'Starting',
  stopping: 'Stopping',
  offline: 'Offline',
  error: 'Error',
  info: 'Info',
  unknown: 'Unknown',
};

const statusColors: Record<StatusKind, string> = {
  running: colors.success,
  starting: colors.warning,
  stopping: '#F08A4B',
  offline: colors.offline,
  error: colors.danger,
  info: colors.info,
  unknown: colors.textMuted,
};

const statusBackgrounds: Record<StatusKind, string> = {
  running: '#35C67A18',
  starting: '#F4B74018',
  stopping: '#F08A4B18',
  offline: '#71809618',
  error: '#F15B6418',
  info: '#4BB4E618',
  unknown: '#71809618',
};

export function StatusBadge({
  compact = false,
  label,
  status,
  style,
}: StatusBadgeProps) {
  const visibleLabel = label ?? defaultLabels[status];
  const statusColor = statusColors[status];

  return (
    <View
      accessibilityLabel={`${visibleLabel} status`}
      accessibilityRole="text"
      style={[
        styles.badge,
        compact && styles.compactBadge,
        {
          backgroundColor: statusBackgrounds[status],
          borderColor: `${statusColor}66`,
        },
        style,
      ]}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.dot, { backgroundColor: statusColor }]}
      />
      <Text
        numberOfLines={1}
        style={[
          styles.label,
          compact && styles.compactLabel,
          { color: statusColor },
        ]}
      >
        {visibleLabel}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: radii.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 30,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  compactBadge: {
    gap: 6,
    minHeight: 26,
    paddingHorizontal: spacing.sm,
  },
  compactLabel: {
    fontSize: 12,
  },
  dot: {
    borderRadius: radii.pill,
    height: 8,
    width: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
});
