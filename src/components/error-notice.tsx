import {
import { Button } from '@/components/button';
import { colors, radii, spacing } from '@/theme/colors';
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';


export interface ErrorNoticeProps {
  title: string;
  message?: string;
  diagnostics?: string;
  retryLabel?: string;
  onRetry?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function ErrorNotice({
  diagnostics,
  message,
  onRetry,
  retryLabel = 'Retry',
  style,
  title,
}: ErrorNoticeProps) {
  return (
    <View
      accessibilityLiveRegion="assertive"
      accessibilityRole="alert"
      style={[styles.notice, style]}
    >
      <View style={styles.content}>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={styles.icon}
        >
          <Text style={styles.iconText}>!</Text>
        </View>
        <View style={styles.copy}>
          <Text selectable style={styles.title}>
            {title}
          </Text>
}
// TODO: Complete implementation of src/components/error-notice.tsx