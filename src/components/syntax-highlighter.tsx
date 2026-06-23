import { StyleSheet, Text, type TextProps } from 'react-native';
import { colors } from '@/theme/colors';


interface SyntaxHighlighterProps extends TextProps {
  code: string;
}

// A simple regex to tokenize basic strings, comments, numbers, keywords, and JSON/YAML keys.
// Capturing groups are used so string.split(regex) returns the matched tokens intermixed with the plain text.
const SYNTAX_REGEX = /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|#.*|\/\/.*|\b\d+(?:\.\d+)?\b|\b(?:true|false|null|if|else|return|const|let|var|function|import|from|export|class|new|this)\b|[a-zA-Z0-9_]+\s*:)/g;

export function SyntaxHighlighter({ code, style, ...props }: SyntaxHighlighterProps) {
  if (!code) {
    return <Text style={[styles.text, style]} {...props} />;
  }

  const parts = code.split(SYNTAX_REGEX);

  return (
}
// TODO: Complete implementation of src/components/syntax-highlighter.tsx