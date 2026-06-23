import { forwardRef, useState, type ReactNode } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { colors, radii, spacing } from '@/theme/colors';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  leftAccessory?: ReactNode;
  rightAccessory?: ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
}

export const TextField = forwardRef<TextInput, TextFieldProps>(
  function TextField(
    {
      accessibilityHint,
      accessibilityLabel,
      containerStyle,
      cursorColor,
      editable = true,
      error,
      hint,
      inputStyle,
      label,
      leftAccessory,
      multiline = false,
      onBlur,
      onFocus,
      placeholderTextColor,
      required = false,
      rightAccessory,
      selectionColor,
      ...textInputProps
    },
    ref,
  ) {
    const [focused, setFocused] = useState(false);

    return (
      <View style={[styles.field, containerStyle]}>
        <Text style={styles.label}>
          {label}
          {required ? <Text style={styles.required}> *</Text> : null}
        </Text>
        <View
          style={[
            styles.inputFrame,
            multiline && styles.multilineFrame,
            focused && styles.focused,
            error && styles.invalid,
            !editable && styles.disabled,
          ]}
        >
          {leftAccessory}
          <TextInput
            ref={ref}
            accessibilityHint={error ?? hint ?? accessibilityHint}
            accessibilityLabel={accessibilityLabel ?? label}
            accessibilityState={{ disabled: !editable }}
            cursorColor={cursorColor ?? colors.primary}
            editable={editable}
            multiline={multiline}
            onBlur={(event) => {
              setFocused(false);
              onBlur?.(event);
            }}
            onFocus={(event) => {
              setFocused(true);
              onFocus?.(event);
            }}
            placeholderTextColor={placeholderTextColor ?? colors.textMuted}
            selectionColor={selectionColor ?? colors.primary}
            style={[
              styles.input,
              multiline && styles.multilineInput,
              inputStyle,
            ]}
            {...textInputProps}
          />
          {rightAccessory}
        </View>
        {error ? (
          <Text
            accessibilityLiveRegion="polite"
            selectable
            style={styles.error}
          >
            {error}
          </Text>
        ) : hint ? (
          <Text selectable style={styles.hint}>
            {hint}
          </Text>
        ) : null}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  disabled: {
    opacity: 0.58,
  },
  error: {
    color: colors.danger,
    fontSize: 13,
    lineHeight: 18,
  },
  field: {
    alignSelf: 'stretch',
    gap: spacing.sm,
  },
  focused: {
    borderColor: colors.primary,
  },
  hint: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  input: {
    color: colors.text,
    flex: 1,
    fontSize: 16,
    minHeight: 24,
    padding: 0,
  },
  inputFrame: {
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderCurve: 'continuous',
    borderRadius: radii.sm,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  invalid: {
    borderColor: colors.danger,
  },
  label: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  multilineFrame: {
    alignItems: 'flex-start',
    minHeight: 112,
  },
  multilineInput: {
    minHeight: 86,
    textAlignVertical: 'top',
  },
  required: {
    color: colors.danger,
  },
});
