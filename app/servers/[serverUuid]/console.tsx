import { Redirect, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import {
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePanelSession } from '@/auth/panel-session';
import { Button, Card, ErrorNotice, Screen, StatusBadge } from '@/components';
import {
import { useServerDetail } from '@/hooks/use-server-detail';
import { useServerResources } from '@/hooks/use-server-resources';
import { colors, radii, spacing } from '@/theme/colors';
import type { PanelCredentials } from '@/types/panel';
import { hasPermission } from '@/utils/permissions';
  FlatList,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

  type ConsoleConnectionPhase,
  type ConsoleLine,
  useConsoleConnection,
} from '@/features/console';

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
}
// TODO: Complete implementation of app/servers/[serverUuid]/console.tsx