import { Redirect, useRouter } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import {
  Button,
  Card,
  ErrorNotice,
  Screen,
  ScreenScrollView,
  StatusBadge,
} from '@/components';
import { usePanelSession } from '@/auth/panel-session';
import { colors, spacing } from '@/theme/colors';

export default function WelcomeScreen() {
  const router = useRouter();
  const { credentials, reloadCredentials, status, storageError } =
    usePanelSession();

  if (status === 'loading') {
    return (
      <Screen edges={['top', 'bottom', 'left', 'right']} style={styles.centered}>
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={styles.loadingText}>Loading secure session…</Text>
      </Screen>
    );
  }

  if (credentials) {
    return <Redirect href="/servers" />;
  }

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']}>
      <ScreenScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <View style={styles.mark}>
            <Text style={styles.markText}>P</Text>
          </View>
          <StatusBadge status="running" label="Mobile server manager" />
          <Text style={styles.title}>Your Pterodactyl servers, in your pocket.</Text>
          <Text selectable style={styles.subtitle}>
            Connect one panel, monitor live resource snapshots, and control
            power, console, files, backups, startup, and activity from your phone.
          </Text>
        </View>

        {storageError ? (
          <ErrorNotice
            title="Secure storage unavailable"
            message={storageError}
            onRetry={() => void reloadCredentials()}
          />
        ) : null}

        <Card>
          <Text style={styles.cardTitle}>Built around Client API safety</Text>
          <View style={styles.points}>
            <Text style={styles.point}>• Client API only under /api/client</Text>
            <Text style={styles.point}>• Key stored with Expo SecureStore</Text>
            <Text style={styles.point}>• No PteroPocket backend</Text>
            <Text style={styles.point}>• Permission-aware power controls</Text>
            <Text style={styles.point}>• Signed transfers stay temporary</Text>
          </View>
        </Card>

        <Button
          label="Add panel"
          onPress={() => router.push('/add-panel')}
        />

        <Text selectable style={styles.disclaimer}>
          Independent, unofficial client. Not affiliated with Pterodactyl
          Software.
        </Text>
      </ScreenScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  cardTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '600',
  },
  centered: {
    alignItems: 'center',
    gap: spacing.md,
    justifyContent: 'center',
  },
  content: {
    justifyContent: 'center',
    minHeight: '100%',
  },
  disclaimer: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  hero: {
    alignItems: 'flex-start',
    gap: spacing.lg,
  },
  loadingText: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  mark: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderCurve: 'continuous',
    borderRadius: 18,
    height: 64,
    justifyContent: 'center',
    width: 64,
  },
  markText: {
    color: colors.text,
    fontSize: 32,
    fontWeight: '800',
  },
  point: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },
  points: {
    gap: spacing.sm,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 16,
    lineHeight: 24,
  },
  title: {
    color: colors.text,
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: -0.8,
    lineHeight: 38,
  },
});
