import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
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
  compressEntries,
  createFolder,
  decompressEntry,
  deleteEntries,
  listDirectory,
  renameEntry,
} from '@/api/files';
import { apiErrorMessage } from '@/api/errors';
import { usePanelSession } from '@/auth/panel-session';
import { Button, Card, ErrorNotice, Screen, Skeleton, StatusBadge } from '@/components';
import { AppIcon } from '@/components/app-icon';
import {
  normalizeDirectoryPath,
  parentDirectory,
  validateFileName,
} from '@/features/files/paths';
import {
  downloadAndShareFile,
  pickUploadFile,
  uploadPickedFile,
  type PickedUpload,
} from '@/features/files/transfers';
import { usePanelClient } from '@/hooks/use-panel-client';
import { useServerDetail } from '@/hooks/use-server-detail';
import { colors, radii, spacing } from '@/theme/colors';
import type { FileEntry } from '@/types/pterodactyl';
import { formatBytes } from '@/utils/format';
import { hasPermission } from '@/utils/permissions';

type FormMode = 'create-folder' | 'rename' | null;

const getFileIcon = (file: FileEntry) => {
  if (!file.isFile) return <AppIcon name="folder.fill" fallback="DIR" color="#54A8FF" size={24} />;
  if (file.isArchive) return <AppIcon name="doc.zipper" fallback="ZIP" color="#E0A84F" size={24} />;
  const name = file.name.toLowerCase();
  if (name.endsWith('.properties') || name.endsWith('.yml') || name.endsWith('.yaml') || name.endsWith('.json') || name.endsWith('.xml') || name.endsWith('.ini') || name.endsWith('.toml')) return <AppIcon name="gearshape.fill" fallback="CFG" color="#36C5A3" size={24} />;
  if (name.endsWith('.jar')) return <AppIcon name="cup.and.saucer.fill" fallback="JAR" color="#FFBD2E" size={24} />;
  if (name.endsWith('.txt') || name.endsWith('.log') || name.endsWith('.md')) return <AppIcon name="doc.text.fill" fallback="TXT" color="#8B949E" size={24} />;
  if (name.endsWith('.png') || name.endsWith('.jpg') || name.endsWith('.jpeg')) return <AppIcon name="photo.fill" fallback="IMG" color="#7C8CFF" size={24} />;
  if (name.endsWith('.sh') || name.endsWith('.bat')) return <AppIcon name="terminal.fill" fallback="SH" color="#FF5F56" size={24} />;
  return <AppIcon name="doc.fill" fallback="FILE" color="#E6EDF3" size={24} />;
};

export default function FilesScreen() {
  const { serverUuid = '' } = useLocalSearchParams<{ serverUuid: string }>();
  const { credentials } = usePanelSession();
  if (!credentials) return <Redirect href="/" />;

  return <FilesContent serverUuid={serverUuid} />;
}

function FilesContent({ serverUuid }: { serverUuid: string }) {
  const router = useRouter();
  const { credentials } = usePanelSession();
  const client = usePanelClient(credentials);
  const queryClient = useQueryClient();
  const detailQuery = useServerDetail(credentials, serverUuid);
  const [directory, setDirectory] = useState('/');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [formMode, setFormMode] = useState<FormMode>(null);
  const [formValue, setFormValue] = useState('');
  const [deleteVisible, setDeleteVisible] = useState(false);
  const [deleteInput, setDeleteInput] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [transferProgress, setTransferProgress] = useState<{
    label: string;
    current: number;
    total: number;
  } | null>(null);
  const transferController = useRef<AbortController | null>(null);

  const directoryQuery = useQuery({
    queryKey: ['files', credentials?.panelUrl, serverUuid, directory],
    queryFn: () => {
      if (!client) throw new Error('Panel client unavailable.');
      return listDirectory(client, serverUuid, directory);
    },
    enabled: client !== null,
  });
  const server = detailQuery.data;
  const files = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase();
    if (!needle) return directoryQuery.data ?? [];
    return (directoryQuery.data ?? []).filter((file) =>
      file.name.toLocaleLowerCase().includes(needle),
    );
  }, [directoryQuery.data, search]);
  const selectedEntries = (directoryQuery.data ?? []).filter((file) =>
    selected.has(file.name),
  );
  const canCreate = server ? hasPermission(server, 'file.create') : false;
  const canUpdate = server ? hasPermission(server, 'file.update') : false;
  const canDelete = server ? hasPermission(server, 'file.delete') : false;
  const canArchive = server ? hasPermission(server, 'file.archive') : false;
  const canReadContent = server
    ? hasPermission(server, 'file.read-content')
    : false;

  const refreshDirectory = async () => {
    setSelected(new Set());
    await queryClient.invalidateQueries({
      queryKey: ['files', credentials?.panelUrl, serverUuid, directory],
    });
  };

  const mutation = useMutation({
    mutationFn: async (action:
      | { type: 'create'; name: string }
      | { type: 'rename'; from: string; to: string }
      | { type: 'delete'; files: string[] }
      | { type: 'compress'; files: string[] }
      | { type: 'decompress'; file: string }) => {
      if (!client) throw new Error('Panel client unavailable.');
      switch (action.type) {
        case 'create':
          await createFolder(client, serverUuid, directory, action.name);
          return `Created folder ${action.name}.`;
        case 'rename':
          await renameEntry(
            client,
            serverUuid,
            directory,
            action.from,
            action.to,
          );
          return `Renamed ${action.from} to ${action.to}.`;
        case 'delete':
          await deleteEntries(client, serverUuid, directory, action.files);
          return `Deleted ${action.files.length} item${action.files.length === 1 ? '' : 's'}.`;
        case 'compress': {
          const archive = await compressEntries(
            client,
            serverUuid,
            directory,
            action.files,
          );
          return `Created ${archive.name}.`;
        }
        case 'decompress':
          await decompressEntry(client, serverUuid, directory, action.file);
          return `Extracted ${action.file}.`;
      }
    },
    retry: false,
    onSuccess: async (message) => {
      setFeedback(message);
      setFormMode(null);
      setFormValue('');
      await refreshDirectory();
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async (picked: PickedUpload) => {
      if (!client) throw new Error('Panel client unavailable.');
      const controller = new AbortController();
      transferController.current = controller;
      setTransferProgress({
        label: `Uploading ${picked.name}`,
        current: 0,
        total: picked.size ?? 0,
      });
      try {
        await uploadPickedFile(
          client,
          serverUuid,
          directory,
          picked,
          (current, total) =>
            setTransferProgress({
              label: `Uploading ${picked.name}`,
              current,
              total,
            }),
          controller.signal,
        );
        return picked.name;
      } finally {
        transferController.current = null;
      }
    },
    retry: false,
    onSuccess: async (name) => {
      setTransferProgress(null);
      setFeedback(`Uploaded ${name}.`);
      await refreshDirectory();
    },
    onError: () => setTransferProgress(null),
  });

  const downloadMutation = useMutation({
    mutationFn: async (file: FileEntry) => {
      if (!client) throw new Error('Panel client unavailable.');
      const controller = new AbortController();
      transferController.current = controller;
      setTransferProgress({
        label: `Downloading ${file.name}`,
        current: 0,
        total: file.size,
      });
      try {
        await downloadAndShareFile(
          client,
          serverUuid,
          file.path,
          file.name,
          (current, total) =>
            setTransferProgress({
              label: `Downloading ${file.name}`,
              current,
              total,
            }),
          controller.signal,
        );
        return file.name;
      } finally {
        transferController.current = null;
      }
    },
    retry: false,
    onSuccess: (name) => {
      setTransferProgress(null);
      setFeedback(`Exported ${name}.`);
    },
    onError: () => setTransferProgress(null),
  });

  const openDirectory = (path: string) => {
    setDirectory(normalizeDirectoryPath(path));
    setSelected(new Set());
    setSearch('');
    setFeedback(null);
    mutation.reset();
  };

  const toggleSelection = (name: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const handleEntryPress = (file: FileEntry) => {
    if (selected.size > 0) {
      toggleSelection(file.name);
      return;
    }
    if (!file.isFile) {
      openDirectory(file.path);
      return;
    }
    if (file.isLikelyEditable && canReadContent) {
      router.push({
        pathname: '/servers/[serverUuid]/file-editor',
        params: {
          serverUuid,
          path: file.path,
          modifiedAt: file.modifiedAt ?? '',
          size: String(file.size),
        },
      });
      return;
    }
    toggleSelection(file.name);
  };

  const submitForm = () => {
    try {
      validateFileName(formValue.trim());
    } catch (error) {
      Alert.alert('Invalid name', apiErrorMessage(error));
      return;
    }
    if (formMode === 'create-folder') {
      mutation.mutate({ type: 'create', name: formValue.trim() });
    } else if (formMode === 'rename' && selectedEntries[0]) {
      mutation.mutate({
        type: 'rename',
        from: selectedEntries[0].name,
        to: formValue.trim(),
      });
    }
  };

  const confirmDelete = () => {
    if (!selectedEntries.length) return;
    setDeleteInput('');
    setDeleteVisible(true);
  };

  const confirmDecompress = (file: FileEntry) => {
    Alert.alert(
      `Extract ${file.name}?`,
      'Existing files with matching paths may be overwritten.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Extract',
          style: 'destructive',
          onPress: () =>
            mutation.mutate({ type: 'decompress', file: file.name }),
        },
      ],
    );
  };

  const startUpload = async () => {
    mutation.reset();
    uploadMutation.reset();
    setFeedback(null);
    try {
      const picked = await pickUploadFile();
      if (!picked) return;
      validateFileName(picked.name);
      const duplicate = (directoryQuery.data ?? []).some(
        (file) => file.name === picked.name,
      );
      if (duplicate) {
        Alert.alert(
          `Overwrite ${picked.name}?`,
          'Upload may replace existing remote file with same name.',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Upload',
              style: 'destructive',
              onPress: () => uploadMutation.mutate(picked),
            },
          ],
        );
        return;
      }
      uploadMutation.mutate(picked);
    } catch (error) {
      Alert.alert('Could not select file', apiErrorMessage(error));
    }
  };

  const transferBusy = uploadMutation.isPending || downloadMutation.isPending;

  if (!credentials) return <Redirect href="/" />;

  return (
    <Screen>
      <FlatList
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
        data={files}
        keyExtractor={(file) => file.path}
        keyboardDismissMode="on-drag"
        refreshControl={
          <RefreshControl
            refreshing={directoryQuery.isRefetching}
            tintColor={colors.primary}
            onRefresh={() => void directoryQuery.refetch()}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <Card>
              <View style={styles.pathRow}>
                <Button
                  disabled={directory === '/'}
                  fullWidth={false}
                  label="Up"
                  onPress={() => openDirectory(parentDirectory(directory))}
                  size="compact"
                  variant="secondary"
                />
                <Text numberOfLines={2} selectable style={styles.path}>
                  {directory}
                </Text>
              </View>
              <TextInput
                accessibilityLabel="Search current folder"
                autoCapitalize="none"
                autoCorrect={false}
                onChangeText={setSearch}
                placeholder="Search current folder"
                placeholderTextColor={colors.textMuted}
                style={styles.search}
                value={search}
              />
              <View style={styles.headerActions}>
                {canCreate ? (
                  <>
                    <Button
                      disabled={transferBusy}
                      fullWidth={false}
                      label="Upload"
                      onPress={() => void startUpload()}
                      size="compact"
                    />
                    <Button
                      fullWidth={false}
                      label="New folder"
                      onPress={() => {
                        setFormMode('create-folder');
                        setFormValue('');
                      }}
                      size="compact"
                      variant="secondary"
                    />
                  </>
                ) : null}
                <StatusBadge
                  compact
                  label={`${directoryQuery.data?.length ?? 0} items`}
                  status="info"
                />
              </View>
            </Card>

            {selectedEntries.length > 0 ? (
              <Card style={styles.selectionCard}>
                <Text style={styles.selectionTitle}>
                  {selectedEntries.length} selected
                </Text>
                <View style={styles.selectionActions}>
                  {selectedEntries.length === 1 && canUpdate ? (
                    <Button
                      fullWidth={false}
                      label="Rename"
                      onPress={() => {
                        setFormMode('rename');
                        setFormValue(selectedEntries[0]?.name ?? '');
                      }}
                      size="compact"
                      variant="secondary"
                    />
                  ) : null}
                  {selectedEntries.length === 1 &&
                  selectedEntries[0]?.isFile &&
                  canReadContent ? (
                    <Button
                      disabled={transferBusy}
                      fullWidth={false}
                      label="Download"
                      loading={downloadMutation.isPending}
                      onPress={() =>
                        selectedEntries[0] &&
                        downloadMutation.mutate(selectedEntries[0])
                      }
                      size="compact"
                      variant="secondary"
                    />
                  ) : null}
                  {canArchive ? (
                    <Button
                      fullWidth={false}
                      label="Compress"
                      loading={
                        mutation.isPending &&
                        mutation.variables?.type === 'compress'
                      }
                      onPress={() =>
                        mutation.mutate({
                          type: 'compress',
                          files: selectedEntries.map((file) => file.name),
                        })
                      }
                      size="compact"
                      variant="secondary"
                    />
                  ) : null}
                  {selectedEntries.length === 1 &&
                  selectedEntries[0]?.isArchive &&
                  canCreate ? (
                    <Button
                      fullWidth={false}
                      label="Extract"
                      onPress={() =>
                        selectedEntries[0] &&
                        confirmDecompress(selectedEntries[0])
                      }
                      size="compact"
                      variant="secondary"
                    />
                  ) : null}
                  {canDelete ? (
                    <Button
                      fullWidth={false}
                      label="Delete"
                      onPress={confirmDelete}
                      size="compact"
                      variant="danger"
                    />
                  ) : null}
                  <Button
                    fullWidth={false}
                    label="Cancel"
                    onPress={() => setSelected(new Set())}
                    size="compact"
                    variant="ghost"
                  />
                </View>
              </Card>
            ) : null}

            {feedback ? (
              <Card style={styles.successCard}>
                <Text selectable style={styles.successText}>
                  {feedback}
                </Text>
              </Card>
            ) : null}
            {transferProgress ? (
              <Card style={styles.transferCard}>
                <Text selectable style={styles.transferTitle}>
                  {transferProgress.label}
                </Text>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width:
                          transferProgress.total > 0
                            ? `${Math.min(
                                100,
                                (transferProgress.current /
                                  transferProgress.total) *
                                  100,
                              )}%`
                            : '8%',
                      },
                    ]}
                  />
                </View>
                <View style={styles.transferRow}>
                  <Text selectable style={styles.transferMeta}>
                    {formatBytes(transferProgress.current)}
                    {transferProgress.total > 0
                      ? ` / ${formatBytes(transferProgress.total)}`
                      : ''}
                  </Text>
                  <Button
                    fullWidth={false}
                    label="Cancel"
                    onPress={() => transferController.current?.abort()}
                    size="compact"
                    variant="danger"
                  />
                </View>
              </Card>
            ) : null}
            {mutation.isError ? (
              <ErrorNotice
                title="File action failed"
                message={apiErrorMessage(mutation.error)}
              />
            ) : null}
            {uploadMutation.isError ? (
              <ErrorNotice
                title="Upload failed"
                message={apiErrorMessage(uploadMutation.error)}
              />
            ) : null}
            {downloadMutation.isError ? (
              <ErrorNotice
                title="Download failed"
                message={apiErrorMessage(downloadMutation.error)}
              />
            ) : null}
            {directoryQuery.isError ? (
              <ErrorNotice
                title="Could not load folder"
                message={apiErrorMessage(directoryQuery.error)}
                onRetry={() => void directoryQuery.refetch()}
              />
            ) : null}
          </View>
        }
        ListEmptyComponent={
          directoryQuery.isLoading ? (
            <View style={{ gap: 1 }}>
              {[1, 2, 3, 4, 5, 6, 7, 8].map(key => (
                <View key={key} style={[styles.fileRow, { backgroundColor: colors.surface }]}>
                  <Skeleton height={24} width={24} borderRadius={4} />
                  <View style={styles.fileCopy}>
                    <Skeleton height={16} width="40%" />
                    <Skeleton height={12} width="25%" style={{ marginTop: 2 }} />
                  </View>
                </View>
              ))}
            </View>
          ) : !directoryQuery.isError ? (
            <Card>
              <Text style={styles.emptyTitle}>
                {search ? 'No matching files' : 'This folder is empty'}
              </Text>
            </Card>
          ) : null
        }
        renderItem={({ item }) => {
          const isSelected = selected.has(item.name);
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              onLongPress={() => toggleSelection(item.name)}
              onPress={() => handleEntryPress(item)}
              style={({ pressed }) => [
                styles.fileRow,
                isSelected && styles.fileRowSelected,
                pressed && styles.fileRowPressed,
              ]}
            >
              <View style={[styles.fileIcon, !item.isFile && { backgroundColor: 'transparent' }]}>
                {getFileIcon(item)}
              </View>
              <View style={styles.fileCopy}>
                <Text numberOfLines={2} style={styles.fileName}>
                  {item.name}
                </Text>
                <Text selectable style={styles.fileMeta}>
                  {item.isFile ? formatBytes(item.size) : 'Folder'}
                  {item.modifiedAt
                    ? ` · ${new Date(item.modifiedAt).toLocaleString()}`
                    : ''}
                </Text>
              </View>
              <Text style={styles.chevron}>
                {isSelected ? '✓' : item.isFile ? '›' : '→'}
              </Text>
            </Pressable>
          );
        }}
        showsVerticalScrollIndicator={false}
      />

      <Modal
        animationType="fade"
        onRequestClose={() => setFormMode(null)}
        transparent
        visible={formMode !== null}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setFormMode(null)}>
          <Pressable
            onPress={(event) => event.stopPropagation()}
            style={styles.modalCard}
          >
            <Text style={styles.modalTitle}>
              {formMode === 'create-folder' ? 'Create folder' : 'Rename item'}
            </Text>
            <TextInput
              accessibilityLabel="File or folder name"
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              onChangeText={setFormValue}
              placeholder="Name"
              placeholderTextColor={colors.textMuted}
              style={styles.modalInput}
              value={formValue}
            />
            <View style={styles.modalActions}>
              <Button
                fullWidth={false}
                label="Cancel"
                onPress={() => setFormMode(null)}
                style={styles.modalButton}
                variant="secondary"
              />
              <Button
                disabled={!formValue.trim()}
                fullWidth={false}
                label={formMode === 'create-folder' ? 'Create' : 'Rename'}
                loading={mutation.isPending}
                onPress={submitForm}
                style={styles.modalButton}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        animationType="fade"
        onRequestClose={() => setDeleteVisible(false)}
        transparent
        visible={deleteVisible}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setDeleteVisible(false)}
        >
          <Pressable
            onPress={(event) => event.stopPropagation()}
            style={styles.modalCard}
          >
            <Text style={styles.deleteTitle}>
              Delete {selectedEntries.length} item
              {selectedEntries.length === 1 ? '' : 's'}?
            </Text>
            <Text selectable style={styles.deleteText}>
              {selectedEntries
                .slice(0, 4)
                .map((file) => file.name)
                .join(', ')}
              {selectedEntries.length > 4
                ? ` and ${selectedEntries.length - 4} more`
                : ''}
              {'\n\n'}This cannot be undone. Type{' '}
              {selectedEntries.length === 1
                ? selectedEntries[0]?.name
                : 'DELETE'}{' '}
              to confirm.
            </Text>
            <TextInput
              accessibilityLabel="Confirm file deletion"
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setDeleteInput}
              placeholder={
                selectedEntries.length === 1
                  ? selectedEntries[0]?.name
                  : 'DELETE'
              }
              placeholderTextColor={colors.textMuted}
              style={styles.modalInput}
              value={deleteInput}
            />
            <View style={styles.modalActions}>
              <Button
                fullWidth={false}
                label="Cancel"
                onPress={() => setDeleteVisible(false)}
                style={styles.modalButton}
                variant="secondary"
              />
              <Button
                disabled={
                  deleteInput !==
                  (selectedEntries.length === 1
                    ? selectedEntries[0]?.name
                    : 'DELETE')
                }
                disabledReason="Type confirmation exactly"
                fullWidth={false}
                label="Delete"
                loading={
                  mutation.isPending && mutation.variables?.type === 'delete'
                }
                onPress={() => {
                  const names = selectedEntries.map((file) => file.name);
                  setDeleteVisible(false);
                  mutation.mutate({ type: 'delete', files: names });
                }}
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
  chevron: {
    color: colors.primary,
    fontSize: 22,
    fontWeight: '600',
  },
  content: {
    alignSelf: 'center',
    flexGrow: 1,
    gap: 1,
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
  emptyTitle: {
    color: colors.textSecondary,
    fontSize: 15,
    textAlign: 'center',
  },
  fileCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  fileIcon: {
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.sm,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  fileMeta: {
    color: colors.textMuted,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  fileName: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  fileRow: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 68,
    padding: spacing.md,
  },
  fileRowPressed: {
    backgroundColor: colors.surfaceRaised,
  },
  fileRowSelected: {
    backgroundColor: '#4F8CFF18',
    borderColor: colors.primary,
  },
  header: {
    gap: spacing.lg,
    paddingBottom: spacing.lg,
  },
  headerActions: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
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
    maxWidth: 420,
    padding: spacing.xl,
    width: '100%',
  },
  modalInput: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.borderStrong,
    borderCurve: 'continuous',
    borderRadius: radii.sm,
    borderWidth: 1,
    color: colors.text,
    fontSize: 16,
    minHeight: 48,
    paddingHorizontal: spacing.md,
  },
  modalTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
  },
  path: {
    color: colors.text,
    flex: 1,
    fontFamily: 'monospace',
    fontSize: 13,
  },
  pathRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  progressFill: {
    backgroundColor: colors.primary,
    borderRadius: 999,
    height: '100%',
  },
  progressTrack: {
    backgroundColor: colors.border,
    borderRadius: 999,
    height: 5,
    overflow: 'hidden',
  },
  search: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderCurve: 'continuous',
    borderRadius: radii.sm,
    borderWidth: 1,
    color: colors.text,
    fontSize: 15,
    minHeight: 46,
    paddingHorizontal: spacing.md,
  },
  selectionActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  selectionCard: {
    borderColor: colors.primary,
  },
  selectionTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  successCard: {
    borderColor: colors.success,
  },
  successText: {
    color: colors.success,
    fontSize: 14,
  },
  transferCard: {
    borderColor: colors.info,
  },
  transferMeta: {
    color: colors.textMuted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  transferRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  transferTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
});
