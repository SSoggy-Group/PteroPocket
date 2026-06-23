import { Redirect, Stack, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
import { apiErrorMessage } from '@/api/errors';
import { usePanelSession } from '@/auth/panel-session';
import {
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useServerPages } from '@/hooks/use-server-pages';
import { colors, radii, spacing } from '@/theme/colors';
import type { ServerSummary } from '@/types/pterodactyl';
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

  AppIcon,
  Card,
  ErrorNotice,
  Screen,
  ServerCard,
  Skeleton,
} from '@/components';

function statusFor(server: ServerSummary) {
  if (server.isSuspended) return { status: 'error' as const, label: 'Suspended' };
  if (server.isInstalling) return { status: 'starting' as const, label: 'Installing' };
  if (server.isTransferring) return { status: 'info' as const, label: 'Transferring' };
  if (server.isNodeUnderMaintenance) {
    return { status: 'error' as const, label: 'Maintenance' };
  }
  if (server.status) {
    return { status: 'error' as const, label: server.status.replaceAll('_', ' ') };
  }
  return { status: 'unknown' as const, label: 'Open' };
}

export default function ServersScreen() {
  const router = useRouter();
  const { credentials } = usePanelSession();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim(), 350);
  const query = useServerPages(credentials, debouncedSearch);
  const servers = useMemo(
    () => query.data?.pages.flatMap((page) => page.servers) ?? [],
    [query.data],
  );
  const total = query.data?.pages[0]?.total ?? 0;

  if (!credentials) return <Redirect href="/" />;

  return (
    <Screen>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              accessibilityLabel="Open settings"
              accessibilityRole="button"
              hitSlop={10}
              onPress={() => router.push('/settings')}
              style={({ pressed }) => [
                styles.headerButton,
                pressed && styles.headerButtonPressed,
              ]}
            >
              <AppIcon
                color={colors.textSecondary}
                fallback="SET"
                name="gear"
                size={19}
              />
            </Pressable>
          ),
        }}
      />
      <FlatList
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
        data={servers}
        keyExtractor={(server) => server.uuid}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching && !query.isFetchingNextPage}
            tintColor={colors.primary}
            onRefresh={() => void query.refetch()}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.panelContext}>
              <View style={styles.liveDot} />
              <View style={styles.panelCopy}>
                <Text style={styles.panelName}>{credentials.panelName}</Text>
                <Text numberOfLines={1} selectable style={styles.panelUrl}>
                  {new URL(credentials.panelUrl).host}
                </Text>
              </View>
}}
// TODO: Complete implementation of app/servers/index.tsx