import { useInfiniteQuery } from '@tanstack/react-query';
import { Redirect, useLocalSearchParams } from 'expo-router';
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

import { listActivity } from '@/api/activity';
import { apiErrorMessage } from '@/api/errors';
import { usePanelSession } from '@/auth/panel-session';
import {
  Card,
  ErrorNotice,
  Screen,
  Skeleton,
  StatusBadge,
} from '@/components';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { usePanelClient } from '@/hooks/use-panel-client';
import { colors, radii, spacing } from '@/theme/colors';
import { redactSensitive } from '@/utils/redact';

function eventLabel(event: string): string {
  return event
    .replaceAll(':', ' · ')
    .replaceAll('.', ' ')
    .replaceAll('-', ' ');
}

function safeMetadata(properties: Record<string, unknown>): string {
  return redactSensitive(
    JSON.stringify(
      properties,
      (key, value) =>
        /password|secret|token|api.?key|command/i.test(key)
          ? '[hidden]'
          : value,
      2,
    ),
  );
}

export default function ActivityScreen() {
  const { serverUuid = '' } = useLocalSearchParams<{ serverUuid: string }>();
  const { credentials } = usePanelSession();
  if (!credentials) return <Redirect href="/" />;

  return <ActivityContent serverUuid={serverUuid} />;
}

function ActivityContent({ serverUuid }: { serverUuid: string }) {
  const { credentials } = usePanelSession();
  const client = usePanelClient(credentials);
  const [filter, setFilter] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const debouncedFilter = useDebouncedValue(filter.trim(), 350);
  const activityQuery = useInfiniteQuery({
    queryKey: ['activity', credentials?.panelUrl, serverUuid, debouncedFilter],
    queryFn: ({ pageParam }) => {
      if (!client) throw new Error('Panel client unavailable.');
      return listActivity(client, serverUuid, pageParam, debouncedFilter);
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.currentPage < lastPage.totalPages
        ? lastPage.currentPage + 1
        : undefined,
    enabled: client !== null,
  });
  const entries = useMemo(
    () => activityQuery.data?.pages.flatMap((page) => page.entries) ?? [],
    [activityQuery.data],
  );

  const toggleExpanded = (id: string) => {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (!credentials) return <Redirect href="/" />;

  return (
    <Screen>
      <FlatList
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
        data={entries}
        keyExtractor={(entry) => entry.id}
        keyboardDismissMode="on-drag"
        onEndReached={() => {
          if (activityQuery.hasNextPage && !activityQuery.isFetchingNextPage) {
            void activityQuery.fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.4}
        refreshControl={
          <RefreshControl
            refreshing={activityQuery.isRefetching}
            tintColor={colors.primary}
            onRefresh={() => void activityQuery.refetch()}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <TextInput
              accessibilityLabel="Filter activity events"
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setFilter}
              placeholder="Filter event, e.g. server:power"
              placeholderTextColor={colors.textMuted}
              style={styles.search}
              value={filter}
            />
            {activityQuery.isError ? (
              <ErrorNotice
                title="Could not load activity"
                message={apiErrorMessage(activityQuery.error)}
                onRetry={() => void activityQuery.refetch()}
              />
            ) : null}
          </View>
        }
        ListEmptyComponent={
          activityQuery.isLoading ? (
            <View style={{ gap: spacing.md }}>
              {[1, 2, 3, 4, 5].map(key => (
                <Card key={key}>
                  <View style={styles.activityHeader}>
                    <View style={styles.activityCopy}>
                      <Skeleton height={18} width="50%" />
                      <Skeleton height={14} width="80%" style={{ marginTop: 2 }} />
                    </View>
                  </View>
                  <View style={[styles.metaRow, { marginTop: spacing.xs }]}>
                    <Skeleton height={12} width="20%" />
                    <Skeleton height={12} width="30%" />
                  </View>
                </Card>
              ))}
            </View>
          ) : !activityQuery.isError ? (
            <Card>
              <Text style={styles.emptyTitle}>No matching activity</Text>
            </Card>
          ) : null
        }
        renderItem={({ item }) => {
          const isExpanded = expanded.has(item.id);
          const hasProperties = Object.keys(item.properties).length > 0;
          return (
            <Pressable
              accessibilityRole={hasProperties ? 'button' : undefined}
              onPress={() => hasProperties && toggleExpanded(item.id)}
            >
              <Card>
                <View style={styles.activityHeader}>
                  <View style={styles.activityCopy}>
                    <Text style={styles.event}>{eventLabel(item.event)}</Text>
                    <Text selectable style={styles.description}>
                      {item.description ?? item.event}
                    </Text>
                  </View>
                  <View style={styles.badges}>
                    {item.isApi ? (
                      <StatusBadge compact label="API" status="info" />
                    ) : null}
                    {hasProperties ? (
                      <Text style={styles.expandIndicator}>
                        {isExpanded ? '−' : '+'}
                      </Text>
                    ) : null}
                  </View>
                </View>
                <View style={styles.metaRow}>
                  <Text selectable style={styles.meta}>
                    {item.actorName ?? 'System'}
                  </Text>
                  <Text selectable style={styles.meta}>
                    {new Date(item.timestamp).toLocaleString()}
                  </Text>
                </View>
                {item.ip ? (
                  <Text selectable style={styles.ip}>
                    IP {item.ip}
                  </Text>
                ) : null}
                {isExpanded ? (
                  <View style={styles.metadataBox}>
                    <Text selectable style={styles.metadata}>
                      {safeMetadata(item.properties)}
                    </Text>
                  </View>
                ) : null}
              </Card>
            </Pressable>
          );
        }}
        showsVerticalScrollIndicator={false}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  activityCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  activityHeader: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  badges: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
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
  emptyTitle: {
    color: colors.textSecondary,
    textAlign: 'center',
  },
  event: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  expandIndicator: {
    color: colors.primary,
    fontSize: 22,
    fontWeight: '600',
  },
  header: {
    gap: spacing.lg,
    paddingBottom: spacing.sm,
  },
  ip: {
    color: colors.textMuted,
    fontFamily: 'monospace',
    fontSize: 11,
  },
  meta: {
    color: colors.textMuted,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  metadata: {
    color: colors.textSecondary,
    fontFamily: 'monospace',
    fontSize: 11,
    lineHeight: 17,
  },
  metadataBox: {
    backgroundColor: colors.console,
    borderCurve: 'continuous',
    borderRadius: radii.sm,
    padding: spacing.md,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  search: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderCurve: 'continuous',
    borderRadius: radii.sm,
    borderWidth: 1,
    color: colors.text,
    fontSize: 15,
    minHeight: 48,
    paddingHorizontal: spacing.md,
  },
});
