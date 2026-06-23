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
              <View style={styles.inputGroup}>
                <TextInput
                  accessibilityLabel="Whitelist player name"
                  autoCapitalize="none"
                  autoCorrect={false}
                  onChangeText={setWhitelistPlayer}
                  placeholder="Player name..."
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                  value={whitelistPlayer}
                />
                <View style={styles.buttonGrid}>
                  <Button
                    disabled={!whitelistPlayer.trim()}
                    label="Add"
                    onPress={() => whitelistAction('add')}
                    style={styles.actionButton}
                    variant="primary"
                  />
                  <Button
                    disabled={!whitelistPlayer.trim()}
                    label="Remove"
                    onPress={() => whitelistAction('remove')}
                    style={styles.actionButton}
                    variant="danger"
                  />
                </View>
              </View>

              <View style={styles.buttonGrid}>
                <Button
                  label="Whitelist On"
                  onPress={() => execute('whitelist on')}
                  style={styles.actionButton}
                  variant="primary"
                />
                <Button
                  label="Whitelist Off"
                  onPress={() => execute('whitelist off')}
                  style={styles.actionButton}
                  variant="secondary"
                />
                <Button
                  label="Reload Whitelist"
                  onPress={() => execute('whitelist reload')}
                  style={styles.actionButton}
                  variant="secondary"
                />
              </View>
            </>
          )}

          <SectionHeader title="Server Control" />
          <View style={styles.buttonGrid}>
            <Button
              label="Reload Configs"
              onPress={() => execute('reload')}
              style={styles.actionButton}
              variant="secondary"
            />
            <Button
              label="Stop Server"
              onPress={() => execute('stop')}
              style={styles.actionButton}
              variant="danger"
            />
          </View>
        </Card>
      </ScreenScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  header: {
    gap: spacing.xs,
  },
  title: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  description: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  broadcastRow: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  inputGroup: {
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  input: {
    flex: 1,
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.borderStrong,
    borderCurve: 'continuous',
    borderRadius: radii.sm,
    borderWidth: 1,
    color: colors.text,
    fontSize: 16,
    minHeight: 56,
    paddingHorizontal: spacing.lg,
  },
  sendButton: {
    minHeight: 56,
    paddingHorizontal: spacing.xl,
  },
  buttonGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  actionButton: {
    flexBasis: '45%',
    flexGrow: 1,
  },
});
