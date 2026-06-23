import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import {
import {
import { apiErrorMessage } from '@/api/errors';
import { usePanelSession } from '@/auth/panel-session';
import { Button, Card, ErrorNotice, Screen, Skeleton, StatusBadge } from '@/components';
import { AppIcon } from '@/components/app-icon';
import {
import {
import { usePanelClient } from '@/hooks/use-panel-client';
import { useServerDetail } from '@/hooks/use-server-detail';
import { colors, radii, spacing } from '@/theme/colors';
import type { FileEntry } from '@/types/pterodactyl';
import { formatBytes } from '@/utils/format';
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

  compressEntries,
  createFolder,
  decompressEntry,
  deleteEntries,
  listDirectory,
  renameEntry,
} from '@/api/files';
  normalizeDirectoryPath,
  parentDirectory,
  validateFileName,
} from '@/features/files/paths';
  downloadAndShareFile,
  pickUploadFile,
  uploadPickedFile,
  type PickedUpload,
} from '@/features/files/transfers';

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
}}}}
// TODO: Complete implementation of app/servers/[serverUuid]/files.tsx