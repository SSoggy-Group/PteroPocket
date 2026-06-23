import { forwardRef, useState, type ReactNode } from 'react';
import {
import { colors, radii, spacing } from '@/theme/colors';
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';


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
}}
// TODO: Complete implementation of src/components/text-field.tsx