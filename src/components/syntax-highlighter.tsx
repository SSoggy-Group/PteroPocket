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
    <Text style={[styles.text, style]} {...props}>
      {parts.map((part, index) => {
        if (!part) return null;

        let color = '#E6EDF3'; // Default off-white text

        if (part.startsWith('"') || part.startsWith("'")) {
          color = '#A5D6FF'; // Light blue for strings
        } else if (part.startsWith('#') || part.startsWith('//')) {
          color = '#8B949E'; // Gray for comments
        } else if (/^\d+(?:\.\d+)?$/.test(part)) {
          color = '#79C0FF'; // Blue for numbers
        } else if (/^(?:true|false|null|if|else|return|const|let|var|function|import|from|export|class|new|this)$/.test(part)) {
          color = '#FF7B72'; // Red/Pink for keywords
        } else if (/:$/.test(part)) {
          color = '#D2A8FF'; // Purple for object keys
        }

        return (
          <Text key={index} style={{ color }}>
            {part}
          </Text>
        );
      })}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: {
    fontFamily: 'monospace',
    fontSize: 13,
    lineHeight: 19,
  },
});
