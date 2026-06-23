import { useInfiniteQuery } from '@tanstack/react-query';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import {
import { listActivity } from '@/api/activity';
import { apiErrorMessage } from '@/api/errors';
import { usePanelSession } from '@/auth/panel-session';
import {
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { usePanelClient } from '@/hooks/use-panel-client';
import { colors, radii, spacing } from '@/theme/colors';
import { redactSensitive } from '@/utils/redact';
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

  Card,
  ErrorNotice,
  Screen,
  Skeleton,
  StatusBadge,
} from '@/components';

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
}}
// TODO: Complete implementation of app/servers/[serverUuid]/activity.tsx