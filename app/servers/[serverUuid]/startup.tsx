import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
import {
import { apiErrorMessage } from '@/api/errors';
import { usePanelSession } from '@/auth/panel-session';
import {
import { usePanelClient } from '@/hooks/use-panel-client';
import { useServerDetail } from '@/hooks/use-server-detail';
import { colors, radii, spacing } from '@/theme/colors';
import type { StartupVariable } from '@/types/pterodactyl';
import { hasPermission } from '@/utils/permissions';
  Alert,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

  getStartupConfig,
  updateStartupVariable,
} from '@/api/startup';
  Button,
  Card,
  ErrorNotice,
  Screen,
  Skeleton,
  StatusBadge,
} from '@/components';

export default function StartupScreen() {
  const { serverUuid = '' } = useLocalSearchParams<{ serverUuid: string }>();
  const { credentials } = usePanelSession();
  if (!credentials) return <Redirect href="/" />;

  return <StartupContent serverUuid={serverUuid} />;
}

function StartupContent({ serverUuid }: { serverUuid: string }) {
  const { credentials } = usePanelSession();
  const client = usePanelClient(credentials);
  const queryClient = useQueryClient();
  const detailQuery = useServerDetail(credentials, serverUuid);
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [editVariable, setEditVariable] = useState<StartupVariable | null>(null);
  const [editValue, setEditValue] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const canUpdate = detailQuery.data
    ? hasPermission(detailQuery.data, 'startup.update')
    : false;

  const startupQuery = useQuery({
    queryKey: ['startup', credentials?.panelUrl, serverUuid],
    queryFn: () => {
      if (!client) throw new Error('Panel client unavailable.');
      return getStartupConfig(client, serverUuid);
    },
    enabled: client !== null,
  });

  const updateMutation = useMutation({
    mutationFn: async ({
      key,
      value,
    }: {
      key: string;
      value: string;
    }) => {
      if (!client) throw new Error('Panel client unavailable.');
      return updateStartupVariable(client, serverUuid, key, value);
    },
    retry: false,
    onSuccess: async (variable) => {
      setEditVariable(null);
      setEditValue('');
      setFeedback(`${variable.environmentKey} updated.`);
      await queryClient.invalidateQueries({
        queryKey: ['startup', credentials?.panelUrl, serverUuid],
      });
    },
  });

  const toggleReveal = (key: string) => {
    setRevealed((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const confirmUpdate = () => {
    if (!editVariable) return;
    Alert.alert(
      `Update ${editVariable.environmentKey}?`,
      'Change takes effect according to server configuration. Restart may be required.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Update',
          onPress: () =>
            updateMutation.mutate({
              key: editVariable.environmentKey,
              value: editValue,
            }),
        },
      ],
    );
  };

  if (!credentials) return <Redirect href="/" />;

  return (
    <Screen>
      <FlatList
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
        data={startupQuery.data?.variables ?? []}
        keyExtractor={(variable) => variable.environmentKey}
        refreshControl={
          <RefreshControl
            refreshing={startupQuery.isRefetching}
            tintColor={colors.primary}
            onRefresh={() => void startupQuery.refetch()}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <Card tone="console">
              <Text style={styles.commandLabel}>Startup command</Text>
              <Text selectable style={styles.command}>
                {startupQuery.data?.startupCommand || 'Loading…'}
              </Text>
            </Card>
            {feedback ? (
              <Card style={styles.successCard}>
                <Text selectable style={styles.successText}>{feedback}</Text>
              </Card>
            ) : null}
            {startupQuery.isError ? (
              <ErrorNotice
                title="Could not load startup configuration"
                message={apiErrorMessage(startupQuery.error)}
                onRetry={() => void startupQuery.refetch()}
              />
            ) : null}
            {updateMutation.isError ? (
              <ErrorNotice
                title="Could not update variable"
                message={apiErrorMessage(updateMutation.error)}
}}}
// TODO: Complete implementation of app/servers/[serverUuid]/startup.tsx