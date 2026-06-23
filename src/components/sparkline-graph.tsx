import { StyleSheet, View } from 'react-native';
import { radii } from '@/theme/colors';


interface SparklineGraphProps {
  data: number[];
  color: string;
  maxPoints?: number;
  maxValue?: number;
}

export function SparklineGraph({ data, color, maxPoints = 20, maxValue }: SparklineGraphProps) {
  // If no data, render an empty state or nothing
  if (!data || data.length === 0) {
    return <View style={styles.container} />;
  }

  // Find the max value to scale the bars, ensure it's > 0
  const computedMax = Math.max(...data, 0.01);
  const maxVal = maxValue ? Math.max(maxValue, computedMax) : computedMax;

  // Pad the array if we have fewer points than maxPoints
  // We want the graph to draw from right to left, so newer data is on the right.
  const displayData = [...data];
  while (displayData.length < maxPoints) {
}}
// TODO: Complete implementation of src/components/sparkline-graph.tsx