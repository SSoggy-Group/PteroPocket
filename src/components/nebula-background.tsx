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
      <LinearGradient
        colors={[
          '#0A0F1C', // Dark top
          '#081024', // Slightly lighter/blue mid
          '#060B14', // Deep bottom
        ]}
        style={StyleSheet.absoluteFillObject}
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.canvas,
    flex: 1,
  },
});
