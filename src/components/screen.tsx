import type { ReactNode } from 'react';
import {
  ScrollView,
  StyleSheet,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import {
  SafeAreaView,
  type Edge,
  type SafeAreaViewProps,
} from 'react-native-safe-area-context';

import { colors, spacing } from '@/theme/colors';

export interface ScreenProps
  extends Omit<SafeAreaViewProps, 'children' | 'edges' | 'style'> {
  children: ReactNode;
  edges?: Edge[];
  style?: StyleProp<ViewStyle>;
}

import { NebulaBackground } from './nebula-background';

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
        {children}
      </SafeAreaView>
    </NebulaBackground>
  );
}

export interface ScreenScrollViewProps
  extends Omit<ScrollViewProps, 'contentContainerStyle'> {
  contentContainerStyle?: StyleProp<ViewStyle>;
  padded?: boolean;
}

export function ScreenScrollView({
  automaticallyAdjustKeyboardInsets = true,
  children,
  contentContainerStyle,
  contentInsetAdjustmentBehavior = 'automatic',
  keyboardDismissMode = 'on-drag',
  keyboardShouldPersistTaps = 'handled',
  padded = true,
  showsVerticalScrollIndicator = false,
  ...scrollViewProps
}: ScreenScrollViewProps) {
  return (
    <ScrollView
      automaticallyAdjustKeyboardInsets={automaticallyAdjustKeyboardInsets}
      contentContainerStyle={[
        styles.scrollContent,
        padded && styles.paddedContent,
        contentContainerStyle,
      ]}
      contentInsetAdjustmentBehavior={contentInsetAdjustmentBehavior}
      keyboardDismissMode={keyboardDismissMode}
      keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      showsVerticalScrollIndicator={showsVerticalScrollIndicator}
      {...scrollViewProps}
      style={[styles.scroll, scrollViewProps.style]}
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  paddedContent: {
    gap: spacing.xl,
    padding: spacing.lg,
  },
  screen: {
    backgroundColor: 'transparent',
    flex: 1,
  },
  scroll: {
    backgroundColor: 'transparent',
    flex: 1,
  },
  scrollContent: {
    alignSelf: 'center',
    flexGrow: 1,
    maxWidth: 720,
    width: '100%',
  },
});
