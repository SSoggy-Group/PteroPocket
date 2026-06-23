import { Redirect, Stack, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { apiErrorMessage } from '@/api/errors';
import { usePanelSession } from '@/auth/panel-session';
import {
  AppIcon,
  Card,
  ErrorNotice,
  Screen,
  ServerCard,
  Skeleton,
} from '@/components';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useServerPages } from '@/hooks/use-server-pages';
import { colors, radii, spacing } from '@/theme/colors';
import type { ServerSummary } from '@/types/pterodactyl';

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
              <Text selectable style={styles.count}>
                {total} server{total === 1 ? '' : 's'}
              </Text>
            </View>
            <View style={styles.searchWrap}>
              <AppIcon
                color={colors.textMuted}
                fallback="/"
                name="magnifyingglass"
                size={16}
              />
              <TextInput
                accessibilityLabel="Search servers"
                autoCapitalize="none"
                autoCorrect={false}
                onChangeText={setSearch}
                placeholder="Find a server"
                placeholderTextColor={colors.textMuted}
                style={styles.search}
                value={search}
              />
            </View>
            <Text style={styles.sectionLabel}>YOUR SERVERS</Text>
            {query.isError ? (
              <ErrorNotice
                title="Could not load servers"
                message={apiErrorMessage(query.error)}
                onRetry={() => void query.refetch()}
              />
            ) : null}
          </View>
        }
        ListEmptyComponent={
          query.isLoading ? (
            <View style={{ gap: spacing.sm }}>
              {[1, 2, 3, 4, 5].map(key => <Skeleton key={key} height={88} borderRadius={radii.md} />)}
            </View>
          ) : !query.isError ? (
            <Card>
              <Text style={styles.emptyTitle}>
                {debouncedSearch ? 'No matching servers' : 'No accessible servers'}
              </Text>
              <Text selectable style={styles.emptyBody}>
                {debouncedSearch
                  ? 'Try another server name.'
                  : 'Check API key account or panel permissions.'}
              </Text>
            </Card>
          ) : null
        }
        ListFooterComponent={
          query.isFetchingNextPage ? (
            <Skeleton height={88} borderRadius={radii.md} style={{ marginTop: spacing.sm }} />
          ) : null
        }
        onEndReached={() => {
          if (query.hasNextPage && !query.isFetchingNextPage) {
            void query.fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.4}
        renderItem={({ item }) => {
          const state = statusFor(item);
          return (
            <ServerCard
              description={item.description}
              name={item.name}
              node={item.node}
              onPress={() =>
                router.push({
                  pathname: '/servers/[serverUuid]',
                  params: { serverUuid: item.uuid },
                })
              }
              resourceNote={`ID ${item.identifier}`}
              status={state.status}
              statusLabel={state.label}
            />
          );
        }}
        showsVerticalScrollIndicator={false}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    alignSelf: 'center',
    flexGrow: 1,
    gap: spacing.sm,
    maxWidth: 720,
    padding: spacing.lg,
    width: '100%',
  },
  count: {
    color: colors.textMuted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  emptyBody: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '600',
  },
  header: {
    gap: spacing.md,
    paddingBottom: spacing.sm,
  },
  headerButton: {
    alignItems: 'center',
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  headerButtonPressed: {
    opacity: 0.55,
  },
  liveDot: {
    backgroundColor: colors.success,
    borderRadius: 999,
    height: 8,
    width: 8,
  },
  panelContext: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 40,
  },
  panelCopy: {
    flex: 1,
    gap: 1,
  },
  panelName: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  panelUrl: {
    color: colors.textMuted,
    fontSize: 11,
  },
  search: {
    color: colors.text,
    flex: 1,
    fontSize: 16,
    minHeight: 44,
    paddingVertical: 0,
  },
  searchWrap: {
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderCurve: 'continuous',
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.md,
  },
  sectionLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    paddingTop: spacing.sm,
  },
});
