import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { colors, spacing } from '@/theme/colors';

interface FeatureRowProps {
  title: string;
  description: string;
  icon: Parameters<typeof AppIcon>[0]['name'];
  fallback: string;
  accent?: string;
  onPress: () => void;
  last?: boolean;
}

export function FeatureRow({
  accent = colors.primary,
  description,
  fallback,
  icon,
  last = false,
  onPress,
  title,
}: FeatureRowProps) {
  return (
    <Pressable
      accessibilityHint={description}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        !last && styles.divider,
        pressed && styles.pressed,
      ]}
    >
      <AppIcon
        color={accent}
        container
        fallback={fallback}
        name={icon}
        size={20}
      />
      <View style={styles.copy}>
        <Text style={styles.title}>{title}</Text>
        <Text numberOfLines={1} style={styles.description}>
          {description}
        </Text>
      </View>
      <AppIcon
        color={colors.textMuted}
        fallback=">"
        name="chevron.right"
        size={14}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  copy: {
    flex: 1,
    gap: 3,
  },
  description: {
    color: colors.textMuted,
    fontSize: 12,
  },
  divider: {
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
  },
  pressed: {
    backgroundColor: colors.surfaceRaised,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 68,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  title: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
});
