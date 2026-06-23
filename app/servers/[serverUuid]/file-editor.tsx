import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
import { useEffect, useMemo, useState } from 'react';
import {
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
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
  Redirect,
  useLocalSearchParams,
  useNavigation,
} from 'expo-router';
  Alert,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

  listDirectory,
  readFileContent,
  writeFileContent,
} from '@/api/files';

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
}}}}}
// TODO: Complete implementation of app/servers/[serverUuid]/file-editor.tsx