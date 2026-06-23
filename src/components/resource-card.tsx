import { StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/card';
import { SparklineGraph } from '@/components/sparkline-graph';
import { colors } from '@/theme/colors';


interface ResourceCardProps {
  label: string;
  value: string;
  detail?: string;
  ratio?: number | null;
  color?: string;
  historyData?: number[];
  maxValue?: number;
}

export function ResourceCard({
  color = colors.primary,
  detail,
  label,
  ratio,
  value,
  historyData,
  maxValue,
}: ResourceCardProps) {
  const progress =
    ratio === null || ratio === undefined
      ? null
      : Math.max(0, Math.min(1, ratio));

  return (
    <Card style={styles.card}>
      <Text style={styles.label}>{label}</Text>
      <Text selectable style={styles.value}>
}
// TODO: Complete implementation of src/components/resource-card.tsx