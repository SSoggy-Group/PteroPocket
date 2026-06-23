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
        {value}
      </Text>
      {detail ? (
        <Text selectable style={styles.detail}>
          {detail}
        </Text>
      ) : null}
      {historyData && historyData.length > 0 ? (
        <SparklineGraph data={historyData} color={color} maxValue={maxValue} />
      ) : progress !== null ? (
        <View style={styles.track}>
          <View
            style={[
              styles.fill,
              { backgroundColor: color, width: `${progress * 100}%` },
            ]}
          />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flexBasis: '47%',
    flexGrow: 1,
    minWidth: 150,
  },
  detail: {
    color: colors.textMuted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  fill: {
    borderRadius: 999,
    height: '100%',
  },
  label: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  track: {
    backgroundColor: colors.border,
    borderRadius: 999,
    height: 4,
    overflow: 'hidden',
  },
  value: {
    color: colors.text,
    fontSize: 26,
    fontVariant: ['tabular-nums'],
    fontWeight: '700',
    letterSpacing: -0.5,
  },
});
