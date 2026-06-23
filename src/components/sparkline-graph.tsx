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
    displayData.unshift(0);
  }

  return (
    <View style={styles.container}>
      {displayData.map((val, index) => {
        const heightPercent = (val / maxVal) * 100;
        return (
          <View key={index} style={styles.barContainer}>
            <View
              style={[
                styles.bar,
                {
                  backgroundColor: color,
                  height: `${Math.max(2, heightPercent)}%`, // At least 2% height so it's visible if > 0
                  opacity: index < maxPoints - data.length ? 0 : 1, // Completely hide padded 0s
                },
              ]}
            />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 24, // Fixed height for the sparkline
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    marginTop: 8,
  },
  barContainer: {
    flex: 1,
    height: '100%',
    justifyContent: 'flex-end',
  },
  bar: {
    width: '100%',
    borderRadius: radii.sm,
    minHeight: 2,
  },
});
