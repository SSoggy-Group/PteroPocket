import type { ReactNode } from 'react';
import {
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, spacing } from '@/theme/colors';
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';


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
}
// TODO: Complete implementation of src/components/button.tsx