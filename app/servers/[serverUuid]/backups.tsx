import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  createBackup,
  deleteBackup,
  getBackupDownloadUrl,
  listBackups,
  toggleBackupLock,
  type CreateBackupInput,
} from '@/api/backups';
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
import { downloadSignedUrlAndShare } from '@/features/files/transfers';
import { useAppActive } from '@/hooks/use-app-active';
import { usePanelClient } from '@/hooks/use-panel-client';
import { useServerDetail } from '@/hooks/use-server-detail';
import { colors, radii, spacing } from '@/theme/colors';
import type { ServerBackup } from '@/types/pterodactyl';
import { formatBytes } from '@/utils/format';
import { hasPermission } from '@/utils/permissions';

function backupStatus(backup: ServerBackup) {
  switch (backup.state) {
    case 'creating':
      return { status: 'starting' as const, label: 'Creating' };
    case 'completed':
      return { status: 'running' as const, label: 'Completed' };
    case 'failed':
      return { status: 'error' as const, label: 'Failed' };
  }
}

export default function BackupsScreen() {
  const { serverUuid = '' } = useLocalSearchParams<{ serverUuid: string }>();
  const { credentials } = usePanelSession();
  if (!credentials) return <Redirect href="/" />;

  return <BackupsContent serverUuid={serverUuid} />;
}

function BackupsContent({ serverUuid }: { serverUuid: string }) {
  const { credentials } = usePanelSession();
  const client = usePanelClient(credentials);
  const queryClient = useQueryClient();
  const detailQuery = useServerDetail(credentials, serverUuid);
  const appActive = useAppActive();
  const [createVisible, setCreateVisible] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ServerBackup | null>(null);
  const [deleteInput, setDeleteInput] = useState('');
  const [name, setName] = useState('');
  const [ignored, setIgnored] = useState('');
  const [locked, setLocked] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<{
    name: string;
    current: number;
    total: number;
  } | null>(null);
  const downloadController = useRef<AbortController | null>(null);
  const server = detailQuery.data;
  const canCreate = server ? hasPermission(server, 'backup.create') : false;
  const canDelete = server ? hasPermission(server, 'backup.delete') : false;
  const canDownload = server ? hasPermission(server, 'backup.download') : false;

  const backupQuery = useInfiniteQuery({
    queryKey: ['backups', credentials?.panelUrl, serverUuid],
    queryFn: ({ pageParam }) => {
      if (!client) throw new Error('Panel client unavailable.');
      return listBackups(client, serverUuid, pageParam);
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.currentPage < lastPage.totalPages
        ? lastPage.currentPage + 1
        : undefined,
    enabled: client !== null,
    refetchInterval: appActive ? 30_000 : false,
  });
  const backups = useMemo(
    () => backupQuery.data?.pages.flatMap((page) => page.backups) ?? [],
    [backupQuery.data],
  );
  const backupCount = backupQuery.data?.pages[0]?.backupCount ?? backups.length;
  const limit = server?.featureLimits.backups ?? 0;
  const limitReached = limit > 0 && backupCount >= limit;

  const refresh = async () => {
    await queryClient.invalidateQueries({
      queryKey: ['backups', credentials?.panelUrl, serverUuid],
    });
  };

  const createMutation = useMutation({
    mutationFn: async (input: CreateBackupInput) => {
      if (!client) throw new Error('Panel client unavailable.');
      return createBackup(client, serverUuid, input);
    },
    retry: false,
    onSuccess: async (backup) => {
      setCreateVisible(false);
      setName('');
      setIgnored('');
      setLocked(false);
      setFeedback(`Backup ${backup.name} started.`);
      await refresh();
    },
  });

  const lockMutation = useMutation({
    mutationFn: async (backup: ServerBackup) => {
      if (!client) throw new Error('Panel client unavailable.');
      return toggleBackupLock(client, serverUuid, backup.uuid);
    },
    retry: false,
    onSuccess: async (backup) => {
      setFeedback(`${backup.name} ${backup.isLocked ? 'locked' : 'unlocked'}.`);
      await refresh();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (backup: ServerBackup) => {
      if (!client) throw new Error('Panel client unavailable.');
      await deleteBackup(client, serverUuid, backup.uuid);
      return backup.name;
    },
    retry: false,
    onSuccess: async (deletedName) => {
      setDeleteTarget(null);
      setDeleteInput('');
      setFeedback(`Deleted ${deletedName}.`);
      await refresh();
    },
  });

  const downloadMutation = useMutation({
    mutationFn: async (backup: ServerBackup) => {
      if (!client) throw new Error('Panel client unavailable.');
      const controller = new AbortController();
      downloadController.current = controller;
      setDownloadProgress({
        name: backup.name,
        current: 0,
        total: backup.sizeBytes,
      });
      try {
        const signedUrl = await getBackupDownloadUrl(
          client,
          serverUuid,
          backup.uuid,
        );
        await downloadSignedUrlAndShare(
          signedUrl,
          `${backup.name}.tar.gz`,
          (current, total) =>
            setDownloadProgress({
              name: backup.name,
              current,
              total,
            }),
          controller.signal,
        );
        return backup.name;
      } finally {
        downloadController.current = null;
      }
    },
    retry: false,
    onSuccess: (backupName) => {
      setDownloadProgress(null);
      setFeedback(`Exported ${backupName}.`);
    },
    onError: () => setDownloadProgress(null),
  });

  if (!credentials) return <Redirect href="/" />;

  return (
    <Screen>
      <FlatList
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
        data={backups}
        keyExtractor={(backup) => backup.uuid}
        onEndReached={() => {
          if (backupQuery.hasNextPage && !backupQuery.isFetchingNextPage) {
            void backupQuery.fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.4}
        refreshControl={
          <RefreshControl
            refreshing={backupQuery.isRefetching}
            tintColor={colors.primary}
            onRefresh={() => void backupQuery.refetch()}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <Card>
              <View style={styles.summaryRow}>
                <View style={styles.summaryCopy}>
                  <Text style={styles.summaryTitle}>Server backups</Text>
                  <Text selectable style={styles.summaryMeta}>
                    {backupCount} / {limit === 0 ? 'unlimited' : limit} used
                  </Text>
                </View>
                {canCreate ? (
                  <Button
                    disabled={limitReached}
                    disabledReason="Backup limit reached"
                    fullWidth={false}
                    label="Create backup"
                    onPress={() => {
                      setFeedback(null);
                      createMutation.reset();
                      setCreateVisible(true);
                    }}
                    size="compact"
                  />
                ) : null}
              </View>
            </Card>

            {feedback ? (
              <Card style={styles.successCard}>
                <Text selectable style={styles.successText}>{feedback}</Text>
              </Card>
            ) : null}
            {downloadProgress ? (
              <Card style={styles.progressCard}>
                <Text style={styles.progressTitle}>
                  Downloading {downloadProgress.name}
                </Text>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width:
                          downloadProgress.total > 0
                            ? `${Math.min(
                                100,
                                (downloadProgress.current /
                                  downloadProgress.total) *
                                  100,
                              )}%`
                            : '8%',
                      },
                    ]}
                  />
                </View>
                <View style={styles.progressRow}>
                  <Text selectable style={styles.summaryMeta}>
                    {formatBytes(downloadProgress.current)}
                  </Text>
                  <Button
                    fullWidth={false}
                    label="Cancel"
                    onPress={() => downloadController.current?.abort()}
                    size="compact"
                    variant="danger"
                  />
                </View>
              </Card>
            ) : null}
            {backupQuery.isError ? (
              <ErrorNotice
                title="Could not load backups"
                message={apiErrorMessage(backupQuery.error)}
                onRetry={() => void backupQuery.refetch()}
              />
            ) : null}
            {createMutation.isError ? (
              <ErrorNotice
                title="Could not create backup"
                message={apiErrorMessage(createMutation.error)}
              />
            ) : null}
            {lockMutation.isError ? (
              <ErrorNotice
                title="Could not change backup lock"
                message={apiErrorMessage(lockMutation.error)}
              />
            ) : null}
            {deleteMutation.isError ? (
              <ErrorNotice
                title="Could not delete backup"
                message={apiErrorMessage(deleteMutation.error)}
              />
            ) : null}
            {downloadMutation.isError ? (
              <ErrorNotice
                title="Could not download backup"
                message={apiErrorMessage(downloadMutation.error)}
              />
            ) : null}
          </View>
        }
        ListEmptyComponent={
          backupQuery.isLoading ? (
            <View style={{ gap: spacing.md }}>
              {[1, 2, 3].map(key => (
                <Card key={key}>
                  <View style={styles.backupHeader}>
                    <View style={styles.backupCopy}>
                      <Skeleton height={20} width="60%" />
                      <Skeleton height={14} width="40%" style={{ marginTop: 4 }} />
                    </View>
                    <Skeleton height={22} width={60} borderRadius={999} />
                  </View>
                  <View style={[styles.actions, { marginTop: spacing.md }]}>
                    <Skeleton height={32} width={80} borderRadius={6} />
                    <Skeleton height={32} width={80} borderRadius={6} />
                    <Skeleton height={32} width={80} borderRadius={6} />
                  </View>
                </Card>
              ))}
            </View>
          ) : !backupQuery.isError ? (
            <Card>
              <Text style={styles.emptyTitle}>No backups yet</Text>
              <Text selectable style={styles.emptyText}>
                Create backup when account has permission and capacity.
              </Text>
            </Card>
          ) : null
        }
        renderItem={({ item }) => {
          const state = backupStatus(item);
          return (
            <Card>
              <View style={styles.backupHeader}>
                <View style={styles.backupCopy}>
                  <Text numberOfLines={2} style={styles.backupName}>
                    {item.name}
                  </Text>
                  <Text selectable style={styles.backupMeta}>
                    {formatBytes(item.sizeBytes)} ·{' '}
                    {new Date(item.createdAt).toLocaleString()}
                  </Text>
                </View>
                <View style={styles.badges}>
                  {item.isLocked ? (
                    <StatusBadge compact label="Locked" status="info" />
                  ) : null}
                  <StatusBadge
                    compact
                    label={state.label}
                    status={state.status}
                  />
                </View>
              </View>
              {item.checksum ? (
                <Text numberOfLines={1} selectable style={styles.checksum}>
                  {item.checksum}
                </Text>
              ) : null}
              <View style={styles.actions}>
                {canDownload && item.state === 'completed' ? (
                  <Button
                    disabled={downloadMutation.isPending}
                    fullWidth={false}
                    label="Download"
                    onPress={() => downloadMutation.mutate(item)}
                    size="compact"
                    variant="secondary"
                  />
                ) : null}
                {canDelete ? (
                  <Button
                    disabled={lockMutation.isPending}
                    fullWidth={false}
                    label={item.isLocked ? 'Unlock' : 'Lock'}
                    onPress={() => lockMutation.mutate(item)}
                    size="compact"
                    variant="secondary"
                  />
                ) : null}
                {canDelete && !item.isLocked ? (
                  <Button
                    fullWidth={false}
                    label="Delete"
                    onPress={() => {
                      setDeleteTarget(item);
                      setDeleteInput('');
                    }}
                    size="compact"
                    variant="danger"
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
        onRequestClose={() => setCreateVisible(false)}
        transparent
        visible={createVisible}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setCreateVisible(false)}
        >
          <Pressable
            onPress={(event) => event.stopPropagation()}
            style={styles.modalCard}
          >
            <Text style={styles.modalTitle}>Create backup</Text>
            <TextInput
              accessibilityLabel="Backup name"
              maxLength={191}
              onChangeText={setName}
              placeholder="Optional name"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              value={name}
            />
            <TextInput
              accessibilityLabel="Ignored backup paths"
              autoCapitalize="none"
              autoCorrect={false}
              multiline
              onChangeText={setIgnored}
              placeholder={'Ignored paths, one per line\ncache\nlogs/latest.log'}
              placeholderTextColor={colors.textMuted}
              style={[styles.input, styles.ignoredInput]}
              textAlignVertical="top"
              value={ignored}
            />
            {canDelete ? (
              <View style={styles.lockRow}>
                <View style={styles.summaryCopy}>
                  <Text style={styles.lockLabel}>Lock backup</Text>
                  <Text selectable style={styles.lockHelp}>
                    Locked backup cannot be deleted until unlocked.
                  </Text>
                </View>
                <Switch onValueChange={setLocked} value={locked} />
              </View>
            ) : null}
            <View style={styles.modalActions}>
              <Button
                fullWidth={false}
                label="Cancel"
                onPress={() => setCreateVisible(false)}
                style={styles.modalButton}
                variant="secondary"
              />
              <Button
                fullWidth={false}
                label="Create"
                loading={createMutation.isPending}
                onPress={() =>
                  createMutation.mutate({
                    name,
                    ignored,
                    isLocked: locked,
                  })
                }
                style={styles.modalButton}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        animationType="fade"
        onRequestClose={() => setDeleteTarget(null)}
        transparent
        visible={deleteTarget !== null}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setDeleteTarget(null)}
        >
          <Pressable
            onPress={(event) => event.stopPropagation()}
            style={styles.modalCard}
          >
            <Text style={styles.deleteTitle}>Delete backup?</Text>
            <Text selectable style={styles.deleteText}>
              This permanently removes {deleteTarget?.name}. Type backup name
              to confirm.
            </Text>
            <TextInput
              accessibilityLabel="Confirm backup deletion"
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setDeleteInput}
              placeholder={deleteTarget?.name}
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              value={deleteInput}
            />
            <View style={styles.modalActions}>
              <Button
                fullWidth={false}
                label="Cancel"
                onPress={() => setDeleteTarget(null)}
                style={styles.modalButton}
                variant="secondary"
              />
              <Button
                disabled={deleteInput !== deleteTarget?.name}
                disabledReason="Type backup name exactly"
                fullWidth={false}
                label="Delete"
                loading={deleteMutation.isPending}
                onPress={() =>
                  deleteTarget && deleteMutation.mutate(deleteTarget)
                }
                style={styles.modalButton}
                variant="danger"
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
  },
  backupCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  backupHeader: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  backupMeta: {
    color: colors.textMuted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  backupName: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  badges: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  checksum: {
    color: colors.textMuted,
    fontFamily: 'monospace',
    fontSize: 10,
  },
  content: {
    alignSelf: 'center',
    flexGrow: 1,
    gap: spacing.md,
    maxWidth: 720,
    padding: spacing.lg,
    width: '100%',
  },
  deleteText: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },
  deleteTitle: {
    color: colors.danger,
    fontSize: 20,
    fontWeight: '700',
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  header: {
    gap: spacing.lg,
    paddingBottom: spacing.sm,
  },
  ignoredInput: {
    minHeight: 110,
    paddingTop: spacing.md,
  },
  input: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.borderStrong,
    borderCurve: 'continuous',
    borderRadius: radii.sm,
    borderWidth: 1,
    color: colors.text,
    fontSize: 15,
    minHeight: 48,
    paddingHorizontal: spacing.md,
  },
  lockHelp: {
    color: colors.textMuted,
    fontSize: 12,
  },
  lockLabel: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  lockRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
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
  progressCard: {
    borderColor: colors.info,
  },
  progressFill: {
    backgroundColor: colors.primary,
    borderRadius: 999,
    height: '100%',
  },
  progressRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  progressTrack: {
    backgroundColor: colors.border,
    borderRadius: 999,
    height: 5,
    overflow: 'hidden',
  },
  successCard: {
    borderColor: colors.success,
  },
  successText: {
    color: colors.success,
    fontSize: 14,
  },
  summaryCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  summaryMeta: {
    color: colors.textMuted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  summaryRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  summaryTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
});
