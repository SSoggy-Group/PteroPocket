import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from '@/theme/colors';


export interface NebulaBackgroundProps {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function NebulaBackground({ children, style }: NebulaBackgroundProps) {
  return (
    <View style={[styles.container, style]}>
}
// TODO: Complete implementation of src/components/nebula-background.tsx