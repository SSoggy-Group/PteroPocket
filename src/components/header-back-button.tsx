import { Pressable, StyleSheet } from 'react-native';
import { AppIcon } from '@/components/app-icon';
import { colors } from '@/theme/colors';


interface HeaderBackButtonProps {
  onPress: () => void;
}

export function HeaderBackButton({ onPress }: HeaderBackButtonProps) {
  return (
    <Pressable
      accessibilityLabel="Back to servers"
      accessibilityRole="button"
      hitSlop={10}
}
// TODO: Complete implementation of src/components/header-back-button.tsx