import { BlurView } from 'expo-blur';
import {
  StyleSheet,
  View,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native';

import { colors, radii, spacing } from '@/theme/colors';

export type CardTone = 'surface' | 'raised' | 'console';
export type CardPadding = 'none' | 'compact' | 'default';

export interface CardProps extends Omit<ViewProps, 'children' | 'style'> {
  children: ReactNode;
  padding?: CardPadding;
  style?: StyleProp<ViewStyle>;
  tone?: CardTone;
}

const toneStyles: Record<CardTone, ViewStyle> = {
  surface: {
    backgroundColor: colors.surface,
  },
  raised: {
    backgroundColor: colors.surfaceRaised,
  },
  console: {
    backgroundColor: colors.console,
  },
};

const paddingStyles: Record<CardPadding, ViewStyle> = {
  none: {},
  compact: {
    padding: spacing.md,
  },
  default: {
    padding: spacing.lg,
  },
};

export function Card({
  children,
  padding = 'default',
  style,
  tone = 'surface',
  ...viewProps
}: CardProps) {
  return (
    <BlurView
      intensity={15}
      tint="dark"
      {...viewProps}
      style={[styles.card, toneStyles[tone], paddingStyles[padding], style]}
    >
      {children}
    </BlurView>
  );
}

const styles = StyleSheet.create({
  card: {
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    gap: spacing.md,
    overflow: 'hidden', // Required for BlurView corners
  },
});
