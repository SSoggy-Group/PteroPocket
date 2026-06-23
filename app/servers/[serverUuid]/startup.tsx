import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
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

import {
  getStartupConfig,
  updateStartupVariable,
} from '@/api/startup';
import { apiErrorMessage } from '@/api/errors';
import { usePanelSession } from '@/auth/panel-session';
import {
  Button,
  Card,
  ErrorNotice,
  Screen,
  Skeleton,
  StatusBadge,
} from '@/components';
import { usePanelClient } from '@/hooks/use-panel-client';
import { useServerDetail } from '@/hooks/use-server-detail';
import { colors, radii, spacing } from '@/theme/colors';
import type { StartupVariable } from '@/types/pterodactyl';
import { hasPermission } from '@/utils/permissions';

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
              />
            ) : null}
          </View>
        }
        ListEmptyComponent={
          startupQuery.isLoading ? (
            <View style={{ gap: spacing.md }}>
              {[1, 2, 3].map(key => (
                <Card key={key}>
                  <View style={styles.variableHeader}>
                    <View style={styles.variableCopy}>
                      <Skeleton height={20} width="60%" />
                      <Skeleton height={14} width="40%" style={{ marginTop: 4 }} />
                    </View>
                    <Skeleton height={22} width={60} borderRadius={999} />
                  </View>
                  <Skeleton height={16} width="100%" style={{ marginVertical: spacing.md }} />
                  <View style={styles.valueBox}>
                    <Skeleton height={16} width="40%" />
                  </View>
                  <Skeleton height={12} width="80%" style={{ marginTop: spacing.md }} />
                </Card>
              ))}
            </View>
          ) : !startupQuery.isError ? (
            <Card>
              <Text style={styles.emptyText}>No visible startup variables</Text>
            </Card>
          ) : null
        }
        renderItem={({ item }) => {
          const showValue = revealed.has(item.environmentKey);
          return (
            <Card>
              <View style={styles.variableHeader}>
                <View style={styles.variableCopy}>
                  <Text style={styles.variableName}>{item.name}</Text>
                  <Text selectable style={styles.environmentKey}>
                    {item.environmentKey}
                  </Text>
                </View>
                <StatusBadge
                  compact
                  label={item.isEditable ? 'Editable' : 'Read only'}
                  status={item.isEditable ? 'info' : 'offline'}
                />
              </View>
              <Text selectable style={styles.description}>
                {item.description}
              </Text>
              <View style={styles.valueBox}>
                <Text selectable style={styles.value}>
                  {showValue ? item.serverValue : '••••••••'}
                </Text>
              </View>
              <Text selectable style={styles.rules}>
                Rules: {item.rules || 'None'}
              </Text>
              <View style={styles.actions}>
                <Button
                  fullWidth={false}
                  label={showValue ? 'Hide value' : 'Show value'}
                  onPress={() => toggleReveal(item.environmentKey)}
                  size="compact"
                  variant="ghost"
                />
                {canUpdate && item.isEditable ? (
                  <Button
                    fullWidth={false}
                    label="Edit"
                    onPress={() => {
                      setFeedback(null);
                      updateMutation.reset();
                      setEditVariable(item);
                      setEditValue(item.serverValue);
                    }}
                    size="compact"
                    variant="secondary"
                  />
                ) : null}
              </View>
            </Card>
          );
        }}
        showsVerticalScrollIndicator={false}
      />

      <Modal
        animationType="fade"
        onRequestClose={() => setEditVariable(null)}
        transparent
        visible={editVariable !== null}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setEditVariable(null)}
        >
          <Pressable
            onPress={(event) => event.stopPropagation()}
            style={styles.modalCard}
          >
            <Text style={styles.modalTitle}>{editVariable?.name}</Text>
            <Text selectable style={styles.environmentKey}>
              {editVariable?.environmentKey}
            </Text>
            <TextInput
              accessibilityLabel={`Value for ${editVariable?.environmentKey}`}
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setEditValue}
              placeholder="Value"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              value={editValue}
            />
            <Text selectable style={styles.rules}>
              Rules: {editVariable?.rules || 'None'}
            </Text>
            <View style={styles.modalActions}>
              <Button
                fullWidth={false}
                label="Cancel"
                onPress={() => setEditVariable(null)}
                style={styles.modalButton}
                variant="secondary"
              />
              <Button
                fullWidth={false}
                label="Update"
                loading={updateMutation.isPending}
                onPress={confirmUpdate}
                style={styles.modalButton}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'flex-end',
  },
  command: {
    color: '#D6DEE8',
    fontFamily: 'monospace',
    fontSize: 12,
    lineHeight: 18,
  },
  commandLabel: {
    color: colors.info,
    fontSize: 12,
    fontWeight: '600',
  },
  content: {
    alignSelf: 'center',
    flexGrow: 1,
    gap: spacing.md,
    maxWidth: 720,
    padding: spacing.lg,
    width: '100%',
  },
  description: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  emptyText: {
    color: colors.textSecondary,
    textAlign: 'center',
  },
  environmentKey: {
    color: colors.info,
    fontFamily: 'monospace',
    fontSize: 12,
  },
  header: {
    gap: spacing.lg,
    paddingBottom: spacing.sm,
  },
  input: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.borderStrong,
    borderCurve: 'continuous',
    borderRadius: radii.sm,
    borderWidth: 1,
    color: colors.text,
    fontFamily: 'monospace',
    fontSize: 15,
    minHeight: 48,
    paddingHorizontal: spacing.md,
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  modalBackdrop: {
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.72)',
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalButton: {
    flex: 1,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderColor: colors.borderStrong,
    borderCurve: 'continuous',
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: spacing.lg,
    maxWidth: 480,
    padding: spacing.xl,
    width: '100%',
  },
  modalTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
  },
  rules: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 16,
  },
  successCard: {
    borderColor: colors.success,
  },
  successText: {
    color: colors.success,
    fontSize: 14,
  },
  value: {
    color: colors.text,
    fontFamily: 'monospace',
    fontSize: 14,
  },
  valueBox: {
    backgroundColor: colors.surfaceRaised,
    borderCurve: 'continuous',
    borderRadius: radii.sm,
    padding: spacing.md,
  },
  variableCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  variableHeader: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  variableName: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
});
