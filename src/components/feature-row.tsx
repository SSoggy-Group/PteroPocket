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
}}
// TODO: Complete implementation of src/components/feature-row.tsx