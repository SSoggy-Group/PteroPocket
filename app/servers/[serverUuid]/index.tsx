import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
import { apiErrorMessage, PterodactylApiError } from '@/api/errors';
import { usePanelSession } from '@/auth/panel-session';
import {
import { useConsoleConnection } from '@/features/console';
import { usePowerAction } from '@/hooks/use-power-action';
import { useServerDetail } from '@/hooks/use-server-detail';
import { useServerResourcesHistory } from '@/hooks/use-server-resources-history';
import { colors, radii, spacing } from '@/theme/colors';
import type { PowerSignal, ProcessState } from '@/types/pterodactyl';
import {
import { isMinecraftServer } from '@/utils/game-detection';
import { hasPermission, powerAvailability } from '@/utils/permissions';
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

  Button,
  Card,
  ErrorNotice,
  FeatureRow,
  ResourceCard,
  Screen,
  ScreenScrollView,
  SectionHeader,
  Skeleton,
  StatusBadge,
  type StatusKind,
} from '@/components';
  formatBytes,
  formatFreshness,
  formatMiBAsBytes,
  formatPercent,
  formatUptime,
} from '@/utils/format';

function processStatus(state: ProcessState): StatusKind {
  switch (state) {
    case 'running':
      return 'running';
    case 'starting':
      return 'starting';
    case 'stopping':
      return 'stopping';
    case 'offline':
      return 'offline';
  }
}

function actionTitle(signal: PowerSignal): string {
  return signal.charAt(0).toUpperCase() + signal.slice(1);
}

export default function ServerOverviewScreen() {
  const router = useRouter();
  const { serverUuid = '' } = useLocalSearchParams<{ serverUuid: string }>();
  const { credentials } = usePanelSession();
  const detailQuery = useServerDetail(credentials, serverUuid);
  const resourcesQuery = useServerResourcesHistory(credentials, serverUuid);
  const power = usePowerAction(credentials, serverUuid);
  const [killInput, setKillInput] = useState('');
  const [killVisible, setKillVisible] = useState(false);
  const [acceptedSignal, setAcceptedSignal] = useState<PowerSignal | null>(null);

  const server = detailQuery.data;
  
  // Mount the console connection silently to feed live stats into the React Query cache!
  useConsoleConnection({
    credentials: credentials!,
    serverUuid,
    enabled: !!server && hasPermission(server, 'websocket.connect'),
  });

  const stats = resourcesQuery.data;
  const memoryLimitBytes = (server?.limits.memoryMiB ?? 0) * 1024 * 1024;
  const diskLimitBytes = (server?.limits.diskMiB ?? 0) * 1024 * 1024;
  const address = server?.primaryAllocation
    ? `${server.primaryAllocation.alias ?? server.primaryAllocation.ip}:${server.primaryAllocation.port}`
    : 'No allocation';
  const operationalWarning = useMemo(() => {
    if (!server) return null;
    if (server.isSuspended) return 'Server is suspended. Controls may be blocked.';
    if (server.isNodeUnderMaintenance) return 'Node is under maintenance.';
    if (server.isTransferring) return 'Server transfer is in progress.';
    if (server.status) return server.status.replaceAll('_', ' ');
    return null;
  }, [server]);
  const powerErrorMessage =
    power.error instanceof PterodactylApiError &&
    power.error.category === 'timeout'
      ? 'Request timed out. Signal may have reached server. Refresh current state before trying again.'
      : power.error
        ? apiErrorMessage(power.error)
        : null;
  const powerStates = server
    ? {
        start: powerAvailability(server, stats?.state ?? null, 'start', power.isPending),
        stop: powerAvailability(server, stats?.state ?? null, 'stop', power.isPending),
        restart: powerAvailability(
          server,
          stats?.state ?? null,
          'restart',
          power.isPending,
        ),
        kill: powerAvailability(server, stats?.state ?? null, 'kill', power.isPending),
      }
    : null;

  if (!credentials) return <Redirect href="/" />;

  const send = (signal: PowerSignal) => {
    setAcceptedSignal(null);
    power.reset();
    power.mutate(signal, {
      onSuccess: () => {
        setAcceptedSignal(signal);
        setTimeout(() => setAcceptedSignal(null), 5_000);
      },
    });
  };

  const confirmStandard = (signal: 'stop' | 'restart') => {
    if (!server) return;
    Alert.alert(
      `${actionTitle(signal)} ${server.name}?`,
      signal === 'stop'
        ? 'Server will receive a graceful stop signal.'
        : 'Server will stop and start again. Active players or tasks may disconnect.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: actionTitle(signal),
          style: signal === 'stop' ? 'destructive' : 'default',
          onPress: () => send(signal),
        },
      ],
    );
  };

  const refreshAll = async () => {
    await Promise.all([detailQuery.refetch(), resourcesQuery.refetch()]);
  };

  return (
    <Screen>
      <ScreenScrollView
        refreshControl={
          <RefreshControl
            refreshing={detailQuery.isRefetching || resourcesQuery.isRefetching}
            tintColor={colors.primary}
            onRefresh={() => void refreshAll()}
          />
        }
      >
        {detailQuery.isError ? (
          <ErrorNotice
            title="Could not load server"
            message={apiErrorMessage(detailQuery.error)}
            onRetry={() => void detailQuery.refetch()}
          />
        ) : null}

        {!server && detailQuery.isLoading ? (
          <Card>
            <View style={styles.titleRow}>
              <View style={styles.titleCopy}>
                <Skeleton height={28} width="60%" />
                <Skeleton height={18} width="40%" />
              </View>
              <Skeleton height={24} width={80} borderRadius={radii.pill} />
            </View>
            <View style={styles.metadataGrid}>
              {[1, 2, 3, 4].map(key => (
                <View key={key} style={styles.metadataItem}>
                  <Skeleton height={14} width="40%" />
                  <Skeleton height={18} width="80%" />
                </View>
              ))}
            </View>
          </Card>
        ) : null}

        {server ? (
          <>
            <Card>
              <View style={styles.titleRow}>
                <View style={styles.titleCopy}>
                  <Text style={styles.title}>{server.name}</Text>
                  <Text selectable style={styles.description}>
                    {server.description ?? 'No description'}
                  </Text>
                </View>
                <StatusBadge
                  status={stats ? processStatus(stats.state) : 'unknown'}
                  label={stats?.state ?? 'Loading'}
                />
              </View>
              <View style={styles.metadataGrid}>
                <View style={styles.metadataItem}>
                  <Text style={styles.metadataLabel}>Address</Text>
                  <Text selectable style={styles.metadataValue}>{address}</Text>
                </View>
                <View style={styles.metadataItem}>
                  <Text style={styles.metadataLabel}>Node</Text>
                  <Text selectable style={styles.metadataValue}>
                    {server.node ?? 'Unknown'}
                  </Text>
                </View>
                <View style={styles.metadataItem}>
                  <Text style={styles.metadataLabel}>Uptime</Text>
                  <Text selectable style={styles.metadataValue}>
                    {formatUptime(stats?.uptimeMs ?? 0)}
                  </Text>
                </View>
                <View style={styles.metadataItem}>
                  <Text style={styles.metadataLabel}>Updated</Text>
                  <Text selectable style={styles.metadataValue}>
                    {stats ? formatFreshness(stats.receivedAt) : 'Waiting'}
                  </Text>
                </View>
              </View>
            </Card>

            {operationalWarning ? (
              <Card style={styles.warningCard}>
                <Text selectable style={styles.warningText}>
                  {operationalWarning}
                </Text>
              </Card>
            ) : null}

            <Card>
              <SectionHeader
                description="Signals are accepted by panel; final state follows on next resource refresh."
                title="Power"
              />
              {power.isError ? (
                <ErrorNotice
                  title={
                    power.error instanceof PterodactylApiError &&
                    power.error.category === 'timeout'
                      ? 'Power delivery unknown'
                      : 'Power action failed'
                  }
                  message={powerErrorMessage ?? 'Power action failed.'}
                />
              ) : null}

              <View style={styles.powerGrid}>
                <Button
                  disabled={!powerStates?.start.allowed}
                  disabledReason={powerStates?.start.reason ?? undefined}
                  fullWidth={false}
                  label={acceptedSignal === 'start' ? 'Sent ✓' : 'Start'}
                  loading={power.isPending && power.variables === 'start'}
}}
// TODO: Complete implementation of app/servers/[serverUuid]/index.tsx