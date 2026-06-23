import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { usePanelSession } from '@/auth/panel-session';
import { PterodactylClient } from '@/api/client';
import { apiErrorMessage } from '@/api/errors';
import { getServers } from '@/api/pterodactyl';
import {
import { colors, spacing } from '@/theme/colors';

  Button,
  Card,
  ErrorNotice,
  Screen,
  ScreenScrollView,
  SectionHeader,
  StatusBadge,
} from '@/components';

export default function SettingsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { clearCredentials, credentials, storageError } = usePanelSession();
  const [clearError, setClearError] = useState<string | null>(null);
  const [cacheMessage, setCacheMessage] = useState<string | null>(null);
  const connectionTest = useMutation({
    mutationFn: () =>
      getServers(new PterodactylClient(credentials!), {
        page: 1,
        perPage: 1,
      }),
  });

  if (!credentials) {
    return <Redirect href="/" />;
  }

  const confirmClear = () => {
    Alert.alert(
      'Clear saved credentials?',
      'PteroPocket will close local session, clear query cache, and delete saved Client API key from secure storage.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear credentials',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setClearError(null);
              try {
                await clearCredentials();
                queryClient.clear();
                router.replace('/');
              } catch {
                setClearError(
                  'Secure storage could not delete saved credentials. Try again before considering logout complete.',
                );
              }
            })();
          },
        },
      ],
    );
  };

  return (
    <Screen>
      <ScreenScrollView>
        {storageError ? (
          <ErrorNotice title="Secure storage error" message={storageError} />
        ) : null}
        {clearError ? (
          <ErrorNotice title="Credentials not cleared" message={clearError} />
        ) : null}

        <SectionHeader
          description="Single-panel secure session"
          title="Panel"
        />
        <Card>
          <View style={styles.row}>
}
// TODO: Complete implementation of app/settings.tsx