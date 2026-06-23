import { Redirect, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePanelSession } from '@/auth/panel-session';
import { Button, Card, ErrorNotice, Screen, StatusBadge } from '@/components';
import {
  type ConsoleConnectionPhase,
  type ConsoleLine,
  useConsoleConnection,
} from '@/features/console';
import { useServerDetail } from '@/hooks/use-server-detail';
import { useServerResources } from '@/hooks/use-server-resources';
import { colors, radii, spacing } from '@/theme/colors';
import type { PanelCredentials } from '@/types/panel';
import { hasPermission } from '@/utils/permissions';

function phaseBadge(phase: ConsoleConnectionPhase) {
  switch (phase) {
    case 'connected':
      return { status: 'running' as const, label: 'Connected' };
    case 'requesting-credentials':
      return { status: 'starting' as const, label: 'Getting token' };
    case 'connecting':
      return { status: 'starting' as const, label: 'Connecting' };
    case 'authenticating':
      return { status: 'starting' as const, label: 'Authenticating' };
    case 'reconnecting':
      return { status: 'starting' as const, label: 'Reconnecting' };
    case 'error':
      return { status: 'error' as const, label: 'Connection error' };
    case 'idle':
      return { status: 'offline' as const, label: 'Paused' };
  }
}

function lineStyle(kind: ConsoleLine['kind']) {
  switch (kind) {
    case 'error':
      return styles.errorLine;
    case 'warning':
      return styles.warningLine;
    case 'system':
      return styles.systemLine;
    case 'console':
      return styles.consoleLine;
  }
}

export default function ConsoleScreen() {
  const { serverUuid = '' } = useLocalSearchParams<{ serverUuid: string }>();
  const { credentials } = usePanelSession();
  if (!credentials) return <Redirect href="/" />;

  return <ConsoleContent credentials={credentials} serverUuid={serverUuid} />;
}

function ConsoleContent({
  credentials,
  serverUuid,
}: {
  credentials: PanelCredentials;
  serverUuid: string;
}) {
  const detailQuery = useServerDetail(credentials, serverUuid);
  const resourceQuery = useServerResources(credentials, serverUuid, false);
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<ConsoleLine>>(null);
  const [command, setCommand] = useState('');
  const [commandError, setCommandError] = useState<string | null>(null);
  const [autoScroll, setAutoScroll] = useState(true);

  const server = detailQuery.data;
  const canConnect = server ? hasPermission(server, 'websocket.connect') : false;
  const canCommand = server ? hasPermission(server, 'control.console') : false;
  const consoleConnection = useConsoleConnection({
    credentials,
    serverUuid,
    enabled: canConnect,
  });
  const phase = phaseBadge(consoleConnection.state.phase);
  const processState = resourceQuery.data?.state ?? 'offline';
  const composerDisabled =
    consoleConnection.state.phase !== 'connected' ||
    !canCommand ||
    processState === 'offline';
  const disabledReason = !canCommand
    ? 'Missing control.console permission'
    : processState === 'offline'
      ? 'Server is offline'
      : consoleConnection.state.phase !== 'connected'
        ? 'Console is not connected'
        : null;

  const submitCommand = () => {
    setCommandError(null);
    const result = consoleConnection.sendCommand(command);
    if (!result.ok) {
      setCommandError(result.reason ?? 'Command was not sent.');
      return;
    }
    setCommand('');
  };

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={90}
        style={styles.flex}
      >
        <View style={styles.toolbar}>
          <View style={styles.statusGroup}>
            <StatusBadge compact label={phase.label} status={phase.status} />
            <StatusBadge compact label={processState} status={processState} />
          </View>
          <View style={styles.toolbarActions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setAutoScroll((current) => !current)}
              style={({ pressed }) => [
                styles.toolbarButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.toolbarButtonText}>
                {autoScroll ? 'Pause scroll' : 'Follow output'}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={consoleConnection.clear}
              style={({ pressed }) => [
                styles.toolbarButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.toolbarButtonText}>Clear</Text>
            </Pressable>
          </View>
        </View>

        {!canConnect && server ? (
          <View style={styles.noticeWrap}>
            <ErrorNotice
              title="Console permission missing"
              message="Account needs websocket.connect permission for this server."
            />
          </View>
        ) : null}

        {consoleConnection.state.error ? (
          <View style={styles.noticeWrap}>
            <ErrorNotice
              title="Console connection problem"
              message={consoleConnection.state.error}
              onRetry={consoleConnection.reconnect}
            />
          </View>
        ) : null}

        {consoleConnection.state.phase === 'reconnecting' ? (
          <Text selectable style={styles.reconnectText}>
            Reconnect attempt {consoleConnection.state.reconnectAttempt}
          </Text>
        ) : null}

        <Card padding="none" style={styles.terminal} tone="console">
          <FlatList
            ref={listRef}
            contentContainerStyle={styles.consoleContent}
            contentInsetAdjustmentBehavior="automatic"
            data={consoleConnection.state.lines}
            keyExtractor={(line) => String(line.id)}
            ListEmptyComponent={
              <Text selectable style={styles.emptyText}>
                {canConnect
                  ? 'Connecting… console output appears here.'
                  : 'Console unavailable for this account.'}
              </Text>
            }
            onContentSizeChange={() => {
              if (autoScroll) {
                listRef.current?.scrollToEnd({ animated: false });
              }
            }}
            onScroll={(event) => {
              const { contentOffset, contentSize, layoutMeasurement } =
                event.nativeEvent;
              const distance =
                contentSize.height -
                layoutMeasurement.height -
                contentOffset.y;
              if (distance > 80 && autoScroll) setAutoScroll(false);
            }}
            renderItem={({ item }) => (
              <View style={styles.lineRow}>
                <Text selectable style={styles.timestamp}>
                  {new Date(item.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </Text>
                <Text selectable style={[styles.line, lineStyle(item.kind)]}>
                  {item.text}
                </Text>
              </View>
            )}
            showsVerticalScrollIndicator={false}
          />
        </Card>

        {commandError ? (
          <Text selectable style={styles.commandError}>
            {commandError}
          </Text>
        ) : null}
        {disabledReason ? (
          <Text selectable style={styles.disabledReason}>
            {disabledReason}
          </Text>
        ) : null}

        <View
          style={[
            styles.composer,
            { paddingBottom: Math.max(insets.bottom, spacing.md) },
          ]}
        >
          <TextInput
            accessibilityLabel="Console command"
            autoCapitalize="none"
            autoCorrect={false}
            blurOnSubmit={false}
            editable={!composerDisabled}
            multiline
            onChangeText={setCommand}
            onSubmitEditing={submitCommand}
            placeholder="Enter server command"
            placeholderTextColor={colors.textMuted}
            returnKeyType="send"
            style={styles.input}
            value={command}
          />
          <Button
            disabled={composerDisabled || command.trim().length === 0}
            disabledReason={disabledReason ?? 'Enter command first'}
            fullWidth={false}
            label="Send"
            onPress={submitCommand}
            style={styles.sendButton}
          />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  commandError: {
    backgroundColor: '#F15B6414',
    color: colors.danger,
    fontSize: 12,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  composer: {
    alignItems: 'flex-end',
    backgroundColor: colors.surface,
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  consoleContent: {
    flexGrow: 1,
    gap: 3,
    padding: spacing.md,
  },
  consoleLine: {
    color: '#D6DEE8',
  },
  disabledReason: {
    color: colors.textMuted,
    fontSize: 12,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
  },
  emptyText: {
    color: colors.textMuted,
    fontFamily: 'monospace',
    fontSize: 13,
  },
  errorLine: {
    color: colors.danger,
  },
  flex: {
    flex: 1,
  },
  input: {
    backgroundColor: colors.console,
    borderColor: colors.borderStrong,
    borderCurve: 'continuous',
    borderRadius: radii.sm,
    borderWidth: 1,
    color: colors.text,
    flex: 1,
    fontFamily: 'monospace',
    fontSize: 14,
    maxHeight: 90,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  line: {
    flex: 1,
    fontFamily: 'monospace',
    fontSize: 12,
    lineHeight: 18,
  },
  lineRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  noticeWrap: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  pressed: {
    opacity: 0.65,
  },
  reconnectText: {
    color: colors.warning,
    fontSize: 12,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
  },
  sendButton: {
    minWidth: 76,
  },
  statusGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  systemLine: {
    color: colors.info,
  },
  terminal: {
    borderRadius: 0,
    flex: 1,
  },
  timestamp: {
    color: colors.textMuted,
    fontFamily: 'monospace',
    fontSize: 10,
    fontVariant: ['tabular-nums'],
    lineHeight: 18,
  },
  toolbar: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  toolbarActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  toolbarButton: {
    borderRadius: radii.sm,
    minHeight: 36,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  toolbarButtonText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  warningLine: {
    color: colors.warning,
  },
});
