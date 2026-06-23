import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Button } from '@/components/button';
import { colors, radii, spacing } from '@/theme/colors';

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
          {message ? (
            <Text selectable style={styles.message}>
              {message}
            </Text>
          ) : null}
          {diagnostics ? (
            <Text selectable style={styles.diagnostics}>
              {diagnostics}
            </Text>
          ) : null}
        </View>
      </View>
      {onRetry ? (
        <Button
          accessibilityLabel={`${retryLabel}: ${title}`}
          fullWidth={false}
          label={retryLabel}
          onPress={onRetry}
          size="compact"
          style={styles.retry}
          variant="secondary"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.md,
  },
  copy: {
    flex: 1,
    gap: spacing.xs,
  },
  diagnostics: {
    color: colors.textMuted,
    fontFamily: 'monospace',
    fontSize: 12,
    lineHeight: 17,
  },
  icon: {
    alignItems: 'center',
    backgroundColor: '#F15B6424',
    borderRadius: radii.pill,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  iconText: {
    color: colors.danger,
    fontSize: 17,
    fontWeight: '700',
  },
  message: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  notice: {
    backgroundColor: '#F15B640D',
    borderColor: '#F15B6452',
    borderCurve: 'continuous',
    borderRadius: radii.md,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.lg,
  },
  retry: {
    alignSelf: 'flex-start',
  },
  title: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 21,
  },
});
