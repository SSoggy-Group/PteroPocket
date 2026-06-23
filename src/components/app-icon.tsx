import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { colors, radii } from '@/theme/colors';

interface AppIconProps {
  name: SymbolViewProps['name'];
  fallback: string;
  size?: number;
  color?: string;
  container?: boolean;
}

export function AppIcon({
  color = colors.textSecondary,
  container = false,
  fallback,
  name,
  size = 20,
}: AppIconProps) {
  const icon =
    process.env.EXPO_OS === 'ios' ? (
      <SymbolView
        name={name}
        resizeMode="scaleAspectFit"
        size={size}
        tintColor={color}
        weight="medium"
      />
    ) : (
      <Text
        accessibilityElementsHidden
        style={[styles.fallback, { color, fontSize: Math.max(10, size * 0.52) }]}
      >
        {fallback}
      </Text>
    );

  if (!container) return icon;

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.container,
        { height: size + 20, width: size + 20 } as ViewStyle,
      ]}
    >
      {icon}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderCurve: 'continuous',
    borderRadius: radii.sm,
    borderWidth: 1,
    justifyContent: 'center',
  },
  fallback: {
    fontWeight: '800',
    letterSpacing: 0.3,
    textAlign: 'center',
  },
});
