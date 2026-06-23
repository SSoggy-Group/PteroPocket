import { Redirect, useRouter } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import {
import { usePanelSession } from '@/auth/panel-session';
import { colors, spacing } from '@/theme/colors';

  Button,
  Card,
  ErrorNotice,
  Screen,
  ScreenScrollView,
  StatusBadge,
} from '@/components';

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
}}
// TODO: Complete implementation of app/index.tsx