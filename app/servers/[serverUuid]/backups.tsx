import {
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import {
import {
import { apiErrorMessage } from '@/api/errors';
import { usePanelSession } from '@/auth/panel-session';
import {
import { downloadSignedUrlAndShare } from '@/features/files/transfers';
import { useAppActive } from '@/hooks/use-app-active';
import { usePanelClient } from '@/hooks/use-panel-client';
import { useServerDetail } from '@/hooks/use-server-detail';
import { colors, radii, spacing } from '@/theme/colors';
import type { ServerBackup } from '@/types/pterodactyl';
import { formatBytes } from '@/utils/format';
import { hasPermission } from '@/utils/permissions';
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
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

  createBackup,
  deleteBackup,
  getBackupDownloadUrl,
  listBackups,
  toggleBackupLock,
  type CreateBackupInput,
} from '@/api/backups';
  Button,
  Card,
  ErrorNotice,
  Screen,
  Skeleton,
  StatusBadge,
} from '@/components';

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
}}}}}
// TODO: Complete implementation of app/servers/[serverUuid]/backups.tsx