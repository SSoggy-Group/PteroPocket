import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, spacing } from '@/theme/colors';

export interface SectionHeaderProps {
  title: string;
  description?: string;
  actionLabel?: string;
  onActionPress?: () => void;
  actionDisabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function SectionHeader({
  actionDisabled = false,
  actionLabel,
  description,
  onActionPress,
  style,
  title,
}: SectionHeaderProps) {
  const showAction = actionLabel && onActionPress;

  return (
    <View style={[styles.header, style]}>
      <View style={styles.copy}>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        {description ? (
          <Text selectable style={styles.description}>
            {description}
          </Text>
        ) : null}
      </View>
      {showAction ? (
        <Pressable
          accessibilityLabel={actionLabel}
          accessibilityRole="button"
          accessibilityState={{ disabled: actionDisabled }}
          disabled={actionDisabled}
          hitSlop={spacing.sm}
          onPress={onActionPress}
          style={({ pressed }) => [
            styles.action,
            pressed && styles.actionPressed,
            actionDisabled && styles.actionDisabled,
          ]}
        >
          <Text style={styles.actionLabel}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  action: {
    alignItems: 'center',
    borderRadius: 8,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.sm,
  },
  actionDisabled: {
    opacity: 0.5,
  },
  actionLabel: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'right',
  },
  actionPressed: {
    backgroundColor: colors.surfaceRaised,
  },
  copy: {
    flex: 1,
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  description: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  header: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  title: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '600',
    lineHeight: 24,
  },
});
