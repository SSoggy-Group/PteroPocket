import {
import { colors, radii, spacing } from '@/theme/colors';
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';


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

// TODO: Complete implementation of src/components/status-badge.tsx