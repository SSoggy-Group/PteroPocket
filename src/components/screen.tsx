import type { ReactNode } from 'react';
import {
import {
import { colors, spacing } from '@/theme/colors';
import { NebulaBackground } from './nebula-background';
  ScrollView,
  StyleSheet,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
  SafeAreaView,
  type Edge,
  type SafeAreaViewProps,
} from 'react-native-safe-area-context';


export interface ScreenProps
  extends Omit<SafeAreaViewProps, 'children' | 'edges' | 'style'> {
  children: ReactNode;
  edges?: Edge[];
  style?: StyleProp<ViewStyle>;
}


export function Screen({
  children,
  edges = ['left', 'right'],
  style,
  ...safeAreaProps
}: ScreenProps) {
  return (
    <NebulaBackground>
      <SafeAreaView
        edges={edges}
        {...safeAreaProps}
        style={[styles.screen, style]}
      >
}
// TODO: Complete implementation of src/components/screen.tsx