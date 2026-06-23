import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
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

import { apiErrorMessage, PterodactylApiError } from '@/api/errors';
import { usePanelSession } from '@/auth/panel-session';
import {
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
import { useConsoleConnection } from '@/features/console';
import { usePowerAction } from '@/hooks/use-power-action';
import { useServerDetail } from '@/hooks/use-server-detail';
import { useServerResourcesHistory } from '@/hooks/use-server-resources-history';
import { colors, radii, spacing } from '@/theme/colors';
import type { PowerSignal, ProcessState } from '@/types/pterodactyl';
import {
  formatBytes,
  formatFreshness,
  formatMiBAsBytes,
  formatPercent,
  formatUptime,
} from '@/utils/format';
import { isMinecraftServer } from '@/utils/game-detection';
import { hasPermission, powerAvailability } from '@/utils/permissions';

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
                  onPress={() => send('start')}
                  style={styles.powerButton}
                  variant={acceptedSignal === 'start' ? 'secondary' : 'primary'}
                />
                <Button
                  disabled={!powerStates?.stop.allowed}
                  disabledReason={powerStates?.stop.reason ?? undefined}
                  fullWidth={false}
                  label={acceptedSignal === 'stop' ? 'Sent ✓' : 'Stop'}
                  loading={power.isPending && power.variables === 'stop'}
                  onPress={() => confirmStandard('stop')}
                  style={styles.powerButton}
                  variant="secondary"
                />
                <Button
                  disabled={!powerStates?.restart.allowed}
                  disabledReason={powerStates?.restart.reason ?? undefined}
                  fullWidth={false}
                  label={acceptedSignal === 'restart' ? 'Sent ✓' : 'Restart'}
                  loading={power.isPending && power.variables === 'restart'}
                  onPress={() => confirmStandard('restart')}
                  style={styles.powerButton}
                  variant="secondary"
                />
              </View>
              <View style={styles.dangerRow}>
                <View style={styles.dangerCopy}>
                  <Text style={styles.dangerTitle}>Force kill</Text>
                  <Text selectable style={styles.dangerText}>
                    Immediate stop. Unsaved server data may be lost.
                  </Text>
                </View>
                <Button
                  disabled={!powerStates?.kill.allowed}
                  disabledReason={powerStates?.kill.reason ?? undefined}
                  fullWidth={false}
                  label="Kill"
                  loading={power.isPending && power.variables === 'kill'}
                  onPress={() => {
                    setKillInput('');
                    setKillVisible(true);
                  }}
                  size="compact"
                  variant="danger"
                />
              </View>
            </Card>

            {hasPermission(server, 'websocket.connect') ? (
              <Card>
                <SectionHeader title="Management" />
                <View>
                  <FeatureRow
                    description="Connect to live terminal"
                    fallback=">_"
                    icon="terminal"
                    onPress={() =>
                      router.push({
                        pathname: '/servers/[serverUuid]/console',
                        params: { serverUuid },
                      })
                    }
                    title="Console"
                    last={false}
                  />
                  {isMinecraftServer(server) ? (
                    <>
                      <FeatureRow
                        description="Manage online players"
                        fallback="Usr"
                        icon="person.2.fill"
                        onPress={() =>
                          router.push({
                            pathname: '/servers/[serverUuid]/players',
                            params: { serverUuid },
                          })
                        }
                        title="Players"
                      />
                      <FeatureRow
                        description="Configure game world"
                        fallback="Wld"
                        icon="globe"
                        onPress={() =>
                          router.push({
                            pathname: '/servers/[serverUuid]/world',
                            params: { serverUuid },
                          })
                        }
                        title="World"
                      />
                    </>
                  ) : null}
                  <FeatureRow
                    description="Execute commands and control"
                    fallback="Adm"
                    icon="shield.fill"
                    onPress={() =>
                      router.push({
                        pathname: '/servers/[serverUuid]/server-admin',
                        params: { serverUuid },
                      })
                    }
                    title="Server Admin"
                    last
                  />
                </View>
              </Card>
            ) : null}

            <Card>
              <SectionHeader title="System" />
              <View>
                {hasPermission(server, 'file.read') ? (
                  <FeatureRow
                    description="Manage server files"
                    fallback="Dir"
                    icon="folder.fill"
                    onPress={() =>
                      router.push({
                        pathname: '/servers/[serverUuid]/files',
                        params: { serverUuid },
                      })
                    }
                    title="Files"
                  />
                ) : null}
                {hasPermission(server, 'backup.read') ? (
                  <FeatureRow
                    description="Create and restore backups"
                    fallback="Bak"
                    icon="archivebox.fill"
                    onPress={() =>
                      router.push({
                        pathname: '/servers/[serverUuid]/backups',
                        params: { serverUuid },
                      })
                    }
                    title="Backups"
                  />
                ) : null}
                {hasPermission(server, 'startup.read') ? (
                  <FeatureRow
                    description="Edit startup variables"
                    fallback="Var"
                    icon="play.rectangle.fill"
                    onPress={() =>
                      router.push({
                        pathname: '/servers/[serverUuid]/startup',
                        params: { serverUuid },
                      })
                    }
                    title="Startup"
                  />
                ) : null}
                {hasPermission(server, 'activity.read') ? (
                  <FeatureRow
                    description="View server activity logs"
                    fallback="Log"
                    icon="list.bullet.clipboard.fill"
                    onPress={() =>
                      router.push({
                        pathname: '/servers/[serverUuid]/activity',
                        params: { serverUuid },
                      })
                    }
                    title="Activity"
                    last
                  />
                ) : null}
              </View>
            </Card>



            {resourcesQuery.isError ? (
              <ErrorNotice
                title="Node statistics unavailable"
                message={apiErrorMessage(resourcesQuery.error)}
                onRetry={() => void resourcesQuery.refetch()}
              />
            ) : null}

            <Card>
              <SectionHeader
                actionDisabled={resourcesQuery.isFetching}
                actionLabel="Refresh"
                onActionPress={() => void resourcesQuery.refetch()}
                title="Resources"
              />
              <View style={styles.resourceGrid}>
                {!stats && resourcesQuery.isLoading ? (
                  [1, 2, 3, 4].map(key => (
                    <Card key={key} style={{ flexBasis: '47%', flexGrow: 1, minWidth: 150 }}>
                      <Skeleton height={14} width="40%" />
                      <Skeleton height={28} width="80%" style={{ marginTop: 8 }} />
                      <Skeleton height={12} width="60%" style={{ marginTop: 8 }} />
                      <Skeleton height={4} width="100%" borderRadius={999} style={{ marginTop: 8 }} />
                    </Card>
                  ))
                ) : (
                  <>
                    <ResourceCard
                      color="#7C8CFF"
                      detail={
                        server.limits.cpuPercent === 0
                          ? 'Unlimited'
                          : `${server.limits.cpuPercent}% limit`
                      }
                      label="CPU"
                      ratio={
                        server.limits.cpuPercent > 0 && stats
                          ? stats.cpuAbsolutePercent / server.limits.cpuPercent
                          : null
                      }
                      value={formatPercent(stats?.cpuAbsolutePercent ?? 0)}
                      historyData={resourcesQuery.history.map(s => s.cpuAbsolutePercent)}
                      maxValue={server.limits.cpuPercent > 0 ? server.limits.cpuPercent : undefined}
                    />
                    <ResourceCard
                      color="#36C5A3"
                      detail={`of ${formatMiBAsBytes(server.limits.memoryMiB)}`}
                      label="Memory"
                      ratio={
                        memoryLimitBytes > 0 && stats
                          ? stats.memoryBytes / memoryLimitBytes
                          : null
                      }
                      value={formatBytes(stats?.memoryBytes ?? 0)}
                      historyData={resourcesQuery.history.map(s => s.memoryBytes)}
                      maxValue={memoryLimitBytes > 0 ? memoryLimitBytes : undefined}
                    />
                    <ResourceCard
                      color="#E0A84F"
                      detail={`of ${formatMiBAsBytes(server.limits.diskMiB)}`}
                      label="Disk"
                      ratio={
                        diskLimitBytes > 0 && stats
                          ? stats.diskBytes / diskLimitBytes
                          : null
                      }
                      value={formatBytes(stats?.diskBytes ?? 0)}
                      historyData={resourcesQuery.history.map(s => s.diskBytes)}
                      maxValue={diskLimitBytes > 0 ? diskLimitBytes : undefined}
                    />
                    <ResourceCard
                      color="#54A8FF"
                      detail={`↓ ${formatBytes(stats?.networkRxBytes ?? 0)}  ↑ ${formatBytes(stats?.networkTxBytes ?? 0)}`}
                      label="Network"
                      value={stats ? 'Live total' : 'Waiting'}
                      historyData={resourcesQuery.history.map(s => s.networkRxBytes + s.networkTxBytes)}
                    />
                  </>
                )}
              </View>
          </Card>


          </>
        ) : null}
      </ScreenScrollView>

      <Modal
        animationType="fade"
        onRequestClose={() => setKillVisible(false)}
        transparent
        visible={killVisible}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setKillVisible(false)}>
          <Pressable
            accessibilityViewIsModal
            onPress={(event) => event.stopPropagation()}
            style={styles.modalCard}
          >
            <Text style={styles.modalTitle}>Force kill {server?.name}?</Text>
            <Text selectable style={styles.modalText}>
              This immediately terminates server process. Type server name to
              confirm.
            </Text>
            <TextInput
              accessibilityLabel="Type server name to confirm kill"
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setKillInput}
              placeholder={server?.name}
              placeholderTextColor={colors.textMuted}
              style={styles.confirmInput}
              value={killInput}
            />
            <View style={styles.modalActions}>
              <Button
                fullWidth={false}
                label="Cancel"
                onPress={() => setKillVisible(false)}
                style={styles.modalButton}
                variant="secondary"
              />
              <Button
                disabled={killInput !== server?.name}
                disabledReason="Type exact server name"
                fullWidth={false}
                label="Force kill"
                onPress={() => {
                  setKillVisible(false);
                  send('kill');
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
  confirmInput: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.borderStrong,
    borderCurve: 'continuous',
    borderRadius: radii.sm,
    borderWidth: 1,
    color: colors.text,
    fontSize: 16,
    minHeight: 48,
    paddingHorizontal: spacing.lg,
  },
  dangerCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  dangerRow: {
    alignItems: 'center',
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: spacing.lg,
    paddingTop: spacing.lg,
  },
  dangerText: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
  dangerTitle: {
    color: colors.danger,
    fontSize: 15,
    fontWeight: '600',
  },
  description: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  metadataGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
  },
  metadataItem: {
    flexBasis: '44%',
    flexGrow: 1,
    gap: spacing.xs,
  },
  metadataLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  metadataValue: {
    color: colors.text,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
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
    maxWidth: 460,
    padding: spacing.xl,
    width: '100%',
  },
  modalText: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },
  modalTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
  },
  muted: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  powerButton: {
    flex: 1,
    minWidth: 96,
  },
  powerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  quickButton: {
    minWidth: 100,
  },
  resourceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  successCard: {
    borderColor: colors.success,
  },
  successText: {
    color: colors.success,
    fontSize: 14,
    fontWeight: '600',
  },
  title: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  titleCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  titleRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  warningCard: {
    borderColor: colors.warning,
  },
  warningText: {
    color: colors.warning,
    fontSize: 14,
    textTransform: 'capitalize',
  },
});
