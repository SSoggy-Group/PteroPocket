import {
import { colors, spacing } from '@/theme/colors';
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';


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
}}
// TODO: Complete implementation of src/components/section-header.tsx