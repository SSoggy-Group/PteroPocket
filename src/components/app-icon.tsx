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
}
// TODO: Complete implementation of src/components/app-icon.tsx