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
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <AppIcon
        color={colors.primary}
        fallback="<"
        name="chevron.left"
        size={18}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    height: 40,
    justifyContent: 'center',
    width: 36,
  },
  pressed: {
    opacity: 0.55,
  },
});
