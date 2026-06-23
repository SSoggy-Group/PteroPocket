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
}
// TODO: Complete implementation of app/+not-found.tsx