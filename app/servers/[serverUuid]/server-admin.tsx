import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { usePanelSession } from '@/auth/panel-session';
import { Button, Card, Screen, ScreenScrollView, SectionHeader } from '@/components';
import { useConsoleConnection } from '@/features/console/use-console-connection';
import { useServerDetail } from '@/hooks/use-server-detail';
import { colors, radii, spacing } from '@/theme/colors';
import { isMinecraftServer } from '@/utils/game-detection';


export default function ServerAdminScreen() {
  const { serverUuid = '' } = useLocalSearchParams<{ serverUuid: string }>();
  const { credentials } = usePanelSession();
  const detailQuery = useServerDetail(credentials, serverUuid);
  
  const { sendCommand } = useConsoleConnection({
    credentials,
    enabled: true,
    serverUuid,
  });

  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [whitelistPlayer, setWhitelistPlayer] = useState('');

  const isMinecraft = useMemo(() => isMinecraftServer(detailQuery.data), [detailQuery.data]);

  const execute = (cmd: string) => {
    sendCommand(cmd);
  };

  const broadcast = () => {
    if (!broadcastMessage.trim()) return;
    sendCommand(`say ${broadcastMessage.trim()}`);
    setBroadcastMessage('');
  };

  const whitelistAction = (action: 'add' | 'remove') => {
    if (!whitelistPlayer.trim()) return;
    sendCommand(`whitelist ${action} ${whitelistPlayer.trim()}`);
    setWhitelistPlayer('');
  };

  return (
    <Screen>
      <ScreenScrollView>
        <Card style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>Server Admin</Text>
            <Text style={styles.description}>
              Use these shortcuts to manage server configuration, broadcast messages, and control the whitelist.
            </Text>
          </View>

          <SectionHeader title="Broadcast Message" />
          <View style={styles.broadcastRow}>
            <TextInput
              accessibilityLabel="Broadcast message"
              autoCapitalize="sentences"
              onChangeText={setBroadcastMessage}
              placeholder="Type a message to broadcast..."
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              value={broadcastMessage}
            />
            <Button
              disabled={!broadcastMessage.trim()}
              label="Send"
              onPress={broadcast}
              style={styles.sendButton}
              variant="primary"
            />
          </View>

          {isMinecraft && (
            <>
              <SectionHeader title="Whitelist Management" />
}}
// TODO: Complete implementation of app/servers/[serverUuid]/server-admin.tsx