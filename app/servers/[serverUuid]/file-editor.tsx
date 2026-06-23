import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Redirect,
  useLocalSearchParams,
  useNavigation,
} from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  listDirectory,
  readFileContent,
  writeFileContent,
} from '@/api/files';
import { apiErrorMessage } from '@/api/errors';
import { usePanelSession } from '@/auth/panel-session';
import { Button, Card, ErrorNotice, Screen, Skeleton, StatusBadge } from '@/components';
import { SyntaxHighlighter } from '@/components/syntax-highlighter';
import { splitServerPath } from '@/features/files/paths';
import { usePanelClient } from '@/hooks/use-panel-client';
import { useServerDetail } from '@/hooks/use-server-detail';
import { colors, radii, spacing } from '@/theme/colors';
import { formatBytes, utf8ByteLength } from '@/utils/format';
import { hasPermission } from '@/utils/permissions';

const EDITOR_SOFT_LIMIT = 1024 * 1024;

class FileConflictError extends Error {
  constructor() {
    super('Remote file changed after editor opened.');
    this.name = 'FileConflictError';
  }
}

export default function FileEditorScreen() {
  const params = useLocalSearchParams<{
    serverUuid: string;
    path: string;
    modifiedAt?: string;
    size?: string;
  }>();
  const { credentials } = usePanelSession();
  if (!credentials) return <Redirect href="/" />;

  return (
    <FileEditorContent
      initialModifiedAt={params.modifiedAt || null}
      path={params.path ?? '/'}
      serverUuid={params.serverUuid ?? ''}
      size={Number(params.size ?? 0)}
    />
  );
}

function FileEditorContent({
  initialModifiedAt,
  path,
  serverUuid,
  size,
}: {
  initialModifiedAt: string | null;
  path: string;
  serverUuid: string;
  size: number;
}) {
  const { credentials } = usePanelSession();
  const client = usePanelClient(credentials);
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const detailQuery = useServerDetail(credentials, serverUuid);
  const [draft, setDraft] = useState<string | null>(null);
  const [baselineModifiedAt, setBaselineModifiedAt] =
    useState<string | null>(initialModifiedAt);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const { directory, name } = useMemo(() => splitServerPath(path), [path]);
  const tooLarge = size > EDITOR_SOFT_LIMIT;
  const canRead = detailQuery.data
    ? hasPermission(detailQuery.data, 'file.read-content')
    : false;
  // Pterodactyl v1.13.0 WriteFileContentRequest checks file.create.
  const canWrite = detailQuery.data
    ? hasPermission(detailQuery.data, 'file.create')
    : false;

  const contentQuery = useQuery({
    queryKey: ['file-content', credentials?.panelUrl, serverUuid, path],
    queryFn: async () => {
      if (!client) throw new Error('Panel client unavailable.');
      return readFileContent(client, serverUuid, path);
    },
    enabled: client !== null && canRead && !tooLarge,
  });

  const effectiveContent = draft ?? contentQuery.data ?? '';
  const dirty =
    draft !== null &&
    contentQuery.data !== undefined &&
    draft !== contentQuery.data;

  useEffect(
    () =>
      navigation.addListener('beforeRemove', (event) => {
        if (!dirty) return;
        event.preventDefault();
        Alert.alert(
          'Discard unsaved changes?',
          'Local file edits will be lost.',
          [
            { text: 'Keep editing', style: 'cancel' },
            {
              text: 'Discard',
              style: 'destructive',
              onPress: () => navigation.dispatch(event.data.action),
            },
          ],
        );
      }),
    [dirty, navigation],
  );

  const saveMutation = useMutation({
    mutationFn: async ({ force }: { force: boolean }) => {
      if (!client || contentQuery.data === undefined) {
        throw new Error('Editor content unavailable.');
      }
      const latest = await listDirectory(client, serverUuid, directory);
      const currentFile = latest.find((file) => file.name === name);
      if (!currentFile) throw new Error('Remote file no longer exists.');
      if (
        !force &&
        baselineModifiedAt &&
        currentFile.modifiedAt &&
        currentFile.modifiedAt !== baselineModifiedAt
      ) {
        throw new FileConflictError();
      }

      await writeFileContent(client, serverUuid, path, effectiveContent);
      const refreshed = await listDirectory(client, serverUuid, directory);
      return (
        refreshed.find((file) => file.name === name)?.modifiedAt ??
        new Date().toISOString()
      );
    },
    retry: false,
    onSuccess: async (modifiedAt) => {
      setDraft(null);
      setBaselineModifiedAt(modifiedAt);
      setSavedMessage('File saved.');
      queryClient.setQueryData(
        ['file-content', credentials?.panelUrl, serverUuid, path],
        effectiveContent,
      );
      await queryClient.invalidateQueries({
        queryKey: ['files', credentials?.panelUrl, serverUuid, directory],
      });
    },
    onError: (error) => {
      if (error instanceof FileConflictError) {
        Alert.alert(
          'Remote file changed',
          'Saving now may overwrite changes made elsewhere.',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Save anyway',
              style: 'destructive',
              onPress: () => saveMutation.mutate({ force: true }),
            },
          ],
        );
      }
    },
  });

  const confirmSave = () => {
    Alert.alert(
      `Save ${name}?`,
      'Current remote file content will be replaced.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Save',
          onPress: () => saveMutation.mutate({ force: false }),
        },
      ],
    );
  };

  if (!credentials) return <Redirect href="/" />;

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={90}
        style={styles.flex}
      >
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <Text numberOfLines={1} style={styles.name}>
              {name}
            </Text>
            <Text numberOfLines={2} selectable style={styles.path}>
              {path}
            </Text>
          </View>
          <StatusBadge
            compact
            label={dirty ? 'Unsaved' : 'Saved'}
            status={dirty ? 'starting' : 'running'}
          />
        </View>

        {tooLarge ? (
          <View style={styles.notice}>
            <ErrorNotice
              title="File too large for mobile editor"
              message={`${formatBytes(size)} exceeds PteroPocket 1 MB editing limit. Download support follows in signed transfer step.`}
            />
          </View>
        ) : null}
        {!canRead && detailQuery.data ? (
          <View style={styles.notice}>
            <ErrorNotice
              title="Read permission missing"
              message="Account needs file.read-content permission."
            />
          </View>
        ) : null}
        {contentQuery.isError ? (
          <View style={styles.notice}>
            <ErrorNotice
              title="Could not read file"
              message={apiErrorMessage(contentQuery.error)}
              onRetry={() => void contentQuery.refetch()}
            />
          </View>
        ) : null}
        {saveMutation.isError &&
        !(saveMutation.error instanceof FileConflictError) ? (
          <View style={styles.notice}>
            <ErrorNotice
              title={
                apiErrorMessage(saveMutation.error).includes('timed out')
                  ? 'Save result unknown'
                  : 'Could not save file'
              }
              message={apiErrorMessage(saveMutation.error)}
            />
          </View>
        ) : null}
        {savedMessage ? (
          <View style={styles.notice}>
            <Card style={styles.successCard}>
              <Text selectable style={styles.successText}>
                {savedMessage}
              </Text>
            </Card>
          </View>
        ) : null}

        <View style={styles.editorContainer}>
          <View style={styles.windowHeader}>
            <Text style={styles.windowTitle}>{name}</Text>
          </View>
          <ScrollView style={styles.editorScroll}>
            <View style={styles.editorContentRow}>
              <View style={styles.gutter}>
                <Text style={styles.gutterText}>
                  {contentQuery.isLoading
                    ? [1, 2, 3, 4, 5, 6, 7, 8].join('\n')
                    : Array.from({ length: Math.max(1, effectiveContent.split('\n').length) }, (_, i) => i + 1).join('\n')}
                </Text>
              </View>
              {contentQuery.isLoading ? (
                <View style={{ flex: 1, padding: spacing.md, gap: 5 }}>
                  <Skeleton height={14} width="80%" borderRadius={2} style={{ backgroundColor: '#30363D' }} />
                  <Skeleton height={14} width="60%" borderRadius={2} style={{ backgroundColor: '#30363D' }} />
                  <Skeleton height={14} width="90%" borderRadius={2} style={{ backgroundColor: '#30363D' }} />
                  <Skeleton height={14} width="40%" borderRadius={2} style={{ backgroundColor: '#30363D' }} />
                  <Skeleton height={14} width="70%" borderRadius={2} style={{ backgroundColor: '#30363D' }} />
                  <Skeleton height={14} width="50%" borderRadius={2} style={{ backgroundColor: '#30363D' }} />
                  <Skeleton height={14} width="85%" borderRadius={2} style={{ backgroundColor: '#30363D' }} />
                  <Skeleton height={14} width="30%" borderRadius={2} style={{ backgroundColor: '#30363D' }} />
                </View>
              ) : (
                <View style={styles.editorLayerContainer}>
                  <SyntaxHighlighter
                    code={effectiveContent}
                    style={[styles.editorInput, styles.highlighterOverlay]}
                  />
                  <TextInput
                    accessibilityLabel={`Edit ${name}`}
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={
                      canWrite && !tooLarge && contentQuery.data !== undefined
                    }
                    multiline
                    scrollEnabled={false}
                    onChangeText={(value) => {
                      setSavedMessage(null);
                      setDraft(value);
                    }}
                    placeholder="File content unavailable"
                    placeholderTextColor={colors.textMuted}
                    style={[styles.editorInput, styles.transparentInput]}
                    textAlignVertical="top"
                    value={effectiveContent}
                  />
                </View>
              )}
            </View>
          </ScrollView>
        </View>

        <View
          style={[
            styles.footer,
            { paddingBottom: Math.max(insets.bottom, spacing.md) },
          ]}
        >
          <Text selectable style={styles.footerNote}>
            {!canWrite
              ? 'Read-only: file.create permission required by Panel v1.13.0.'
              : `${formatBytes(utf8ByteLength(effectiveContent))} local draft`}
          </Text>
          <Button
            disabled={!dirty || !canWrite || saveMutation.isPending}
            disabledReason={
              !canWrite ? 'Missing file.create permission' : 'No unsaved changes'
            }
            fullWidth={false}
            label="Save"
            loading={saveMutation.isPending}
            loadingLabel="Saving…"
            onPress={confirmSave}
          />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  footer: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  footerNote: {
    color: colors.textMuted,
    flex: 1,
    fontSize: 11,
    lineHeight: 16,
  },
  header: {
    alignItems: 'flex-start',
    backgroundColor: colors.surface,
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  headerCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  name: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
  },
  notice: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  path: {
    color: colors.textMuted,
    fontFamily: 'monospace',
    fontSize: 11,
  },
  successCard: {
    borderColor: colors.success,
    padding: spacing.md,
  },
  successText: {
    color: colors.success,
    fontSize: 13,
  },
  editorContainer: {
    flex: 1,
    backgroundColor: '#0D1117',
    margin: spacing.md,
    borderRadius: radii.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  windowHeader: {
    backgroundColor: '#161B22',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#30363D',
  },
  windowTitle: {
    color: '#8B949E',
    fontSize: 12,
    fontFamily: 'monospace',
  },
  editorScroll: {
    flex: 1,
  },
  editorContentRow: {
    flexDirection: 'row',
    minHeight: '100%',
  },
  gutter: {
    backgroundColor: '#161B22',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRightWidth: 1,
    borderRightColor: '#30363D',
    minWidth: 40,
    alignItems: 'flex-end',
  },
  gutterText: {
    color: '#484F58',
    fontFamily: 'monospace',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'right',
  },
  editorInput: {
    color: colors.success,
    flex: 1,
    fontFamily: 'monospace',
    fontSize: 13,
    lineHeight: 19,
    padding: spacing.md,
  },
  editorLayerContainer: {
    flex: 1,
    position: 'relative',
  },
  highlighterOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  transparentInput: {
    color: 'transparent',
  },
});
