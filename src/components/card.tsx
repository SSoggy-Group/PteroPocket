import { BlurView } from 'expo-blur';
import {
import { colors, radii, spacing } from '@/theme/colors';
  StyleSheet,
  View,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native';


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
}}
// TODO: Complete implementation of src/components/card.tsx