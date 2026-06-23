import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';

import { colors, spacing } from '@/theme/colors';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'default' | 'compact';

export interface ButtonProps
  extends Omit<PressableProps, 'children' | 'disabled' | 'style'> {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  loadingLabel?: string;
  disabled?: boolean;
  disabledReason?: string;
  fullWidth?: boolean;
  leftAccessory?: ReactNode;
  rightAccessory?: ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

const containerStyles: Record<ButtonVariant, ViewStyle> = {
  primary: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  secondary: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  ghost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
  danger: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderColor: 'rgba(239, 68, 68, 0.5)',
  },
};

const pressedStyles: Record<ButtonVariant, ViewStyle> = {
  primary: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  secondary: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  ghost: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  danger: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
};

const labelStyles: Record<ButtonVariant, TextStyle> = {
  primary: {
    color: colors.text,
  },
  secondary: {
    color: colors.text,
  },
  ghost: {
    color: colors.primary,
  },
  danger: {
    color: colors.text,
  },
};

const spinnerColors: Record<ButtonVariant, string> = {
  primary: colors.text,
  secondary: colors.text,
  ghost: colors.primary,
  danger: colors.text,
};

export function Button({
  accessibilityHint,
  accessibilityLabel,
  disabled = false,
  disabledReason,
  fullWidth = true,
  label,
  leftAccessory,
  loading = false,
  loadingLabel,
  rightAccessory,
  size = 'default',
  style,
  textStyle,
  variant = 'primary',
  ...pressableProps
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const visibleLabel = loading ? (loadingLabel ?? label) : label;
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

  return (
    <Animated.View style={[fullWidth && styles.fullWidth, style, animatedStyle]}>
      <AnimatedPressable
        accessibilityHint={
          disabled && disabledReason ? disabledReason : accessibilityHint
        }
        accessibilityLabel={accessibilityLabel ?? visibleLabel}
        accessibilityRole="button"
        accessibilityState={{ busy: loading, disabled: isDisabled }}
        disabled={isDisabled}
        {...pressableProps}
        onPressIn={(e) => {
          if (!isDisabled) scale.value = withSpring(0.94, { stiffness: 300, damping: 15 });
          if (pressableProps.onPressIn) pressableProps.onPressIn(e);
        }}
        onPressOut={(e) => {
          scale.value = withSpring(1, { stiffness: 300, damping: 15 });
          if (pressableProps.onPressOut) pressableProps.onPressOut(e);
        }}
        style={({ pressed }) => [
          styles.pressableContainer,
          size === 'compact' ? styles.compactOuter : styles.defaultSizeOuter,
          isDisabled && styles.disabled,
          variant === 'primary' && !isDisabled && styles.neonGlow,
        ]}
      >
        {({ pressed }) => (
          <BlurView
            intensity={variant === 'ghost' ? 0 : 40}
            tint="dark"
            style={[
              styles.button,
              size === 'compact' ? styles.compact : styles.defaultSize,
              containerStyles[variant],
              pressed && !isDisabled && pressedStyles[variant],
            ]}
          >
            {variant === 'primary' && !isDisabled ? (
              <LinearGradient 
                colors={['rgba(168, 85, 247, 0.7)', 'rgba(59, 130, 246, 0.7)']} 
                start={{x: 0, y: 0}} 
                end={{x: 1, y: 1}} 
                style={StyleSheet.absoluteFillObject} 
              />
            ) : null}
            {variant === 'danger' && !isDisabled ? (
              <LinearGradient 
                colors={['rgba(239, 68, 68, 0.7)', 'rgba(153, 27, 27, 0.7)']} 
                start={{x: 0, y: 0}} 
                end={{x: 1, y: 1}} 
                style={StyleSheet.absoluteFillObject} 
              />
            ) : null}
            {loading ? (
              <ActivityIndicator color={spinnerColors[variant]} size="small" />
            ) : (
              leftAccessory
            )}
            <Text
              numberOfLines={2}
              style={[styles.label, labelStyles[variant], textStyle]}
            >
              {visibleLabel}
            </Text>
            {!loading && rightAccessory}
          </BlurView>
        )}
      </AnimatedPressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pressableContainer: {
    borderRadius: 999,
    // Do not clip here, otherwise shadows get cut off and the inner border looks weird
  },
  button: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    overflow: 'hidden', // Clip the blur view itself
  },
  compactOuter: {
    minHeight: 44,
  },
  defaultSizeOuter: {
    minHeight: 48,
  },
  compact: {
    minHeight: 44,
    paddingVertical: spacing.sm,
  },
  defaultSize: {
    minHeight: 48,
    paddingVertical: spacing.md,
  },
  disabled: {
    opacity: 0.52,
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  label: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
  neonGlow: {
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.6,
    shadowRadius: 16,
    elevation: 8,
  },
});
