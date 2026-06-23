import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { usePanelSession } from '@/auth/panel-session';
import { PterodactylClient } from '@/api/client';
import { apiErrorMessage } from '@/api/errors';
import { getServers } from '@/api/pterodactyl';
import {
  Button,
  Card,
  ErrorNotice,
  Screen,
  ScreenScrollView,
  SectionHeader,
  StatusBadge,
} from '@/components';
import { colors, spacing } from '@/theme/colors';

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
            <View style={styles.copy}>
              <Text style={styles.label}>{credentials.panelName}</Text>
              <Text selectable style={styles.value}>
                {credentials.panelUrl}
              </Text>
            </View>
            <StatusBadge status="running" label="Saved" compact />
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Client API key</Text>
            <Text selectable style={styles.secretValue}>
              Stored securely · never displayed
            </Text>
          </View>
        </Card>
        {connectionTest.isError ? (
          <ErrorNotice
            title="Connection test failed"
            message={apiErrorMessage(connectionTest.error)}
          />
        ) : null}
        {connectionTest.isSuccess ? (
          <Card style={styles.successCard}>
            <Text selectable style={styles.successText}>
              Panel connection works.
            </Text>
          </Card>
        ) : null}
        <View style={styles.actionRow}>
          <Button
            fullWidth={false}
            label="Test connection"
            loading={connectionTest.isPending}
            onPress={() => connectionTest.mutate()}
            variant="secondary"
          />
          <Button
            fullWidth={false}
            label="Replace API key"
            onPress={() => router.push('/add-panel')}
            variant="secondary"
          />
        </View>

        <SectionHeader
          description="No analytics, backend, direct Wings credentials, or Admin API."
          title="Security boundary"
        />
        <Card>
          <Text selectable style={styles.note}>
            WebSocket JWTs and signed file URLs stay in memory only. Power
            actions, commands, file edits, deletes, backup operations, and
            startup changes respect server permissions and confirmations.
            Backup restore and reinstall remain unavailable.
          </Text>
        </Card>

        <SectionHeader title="Local data" />
        {cacheMessage ? (
          <Card style={styles.successCard}>
            <Text selectable style={styles.successText}>{cacheMessage}</Text>
          </Card>
        ) : null}
        <Button
          label="Clear cached server data"
          onPress={() => {
            queryClient.clear();
            setCacheMessage('Cached server data cleared. Credentials remain saved.');
          }}
          variant="secondary"
        />
        <Button
          label="Clear saved credentials"
          onPress={confirmClear}
          variant="danger"
        />

        <Text selectable style={styles.version}>
          PteroPocket 0.6.0 · MVP feature set
        </Text>
      </ScreenScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  copy: {
    flex: 1,
    gap: spacing.xs,
  },
  label: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  note: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },
  row: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  secretValue: {
    color: colors.success,
    flex: 1,
    fontSize: 13,
    textAlign: 'right',
  },
  successCard: {
    borderColor: colors.success,
  },
  successText: {
    color: colors.success,
    fontSize: 14,
  },
  value: {
    color: colors.textMuted,
    fontFamily: 'monospace',
    fontSize: 12,
  },
  version: {
    color: colors.textMuted,
    fontSize: 12,
    textAlign: 'center',
  },
});
