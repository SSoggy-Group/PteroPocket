import { useRouter } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import { Button, Card, Screen, ScreenScrollView } from '@/components';
import { colors } from '@/theme/colors';

export default function NotFoundScreen() {
  const router = useRouter();

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']}>
      <ScreenScrollView contentContainerStyle={styles.content}>
        <Card>
          <Text style={styles.title}>Screen not found</Text>
          <Text selectable style={styles.body}>
            Route does not exist or is no longer available.
          </Text>
          <Button label="Return home" onPress={() => router.replace('/')} />
        </Card>
      </ScreenScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  content: {
    justifyContent: 'center',
  },
  title: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '600',
  },
});
