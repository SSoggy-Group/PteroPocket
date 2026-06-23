import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View, ScrollView, Image, Pressable, Modal, Alert, ActivityIndicator } from 'react-native';

import { usePanelSession } from '@/auth/panel-session';
import { Button, Card, Screen, ScreenScrollView, SectionHeader } from '@/components';
import { useConsoleConnection } from '@/features/console/use-console-connection';
import { useMinecraftPlayers, type MinecraftPlayer } from '@/hooks/use-minecraft-players';
import { useServerDetail } from '@/hooks/use-server-detail';
import { colors, radii, spacing } from '@/theme/colors';

export default function PlayersScreen() {
  const router = useRouter();
  const { serverUuid = '' } = useLocalSearchParams<{ serverUuid: string }>();
  const { credentials } = usePanelSession();
  
  const { data: server } = useServerDetail(credentials, serverUuid);
  const primaryAllocation = server?.primaryAllocation;

  const { data: players = [], isLoading } = useMinecraftPlayers(
    primaryAllocation?.ip,
    primaryAllocation?.port,
  );
  
  // Establish headless console connection
  const { sendCommand } = useConsoleConnection({
    credentials,
    enabled: true,
    serverUuid,
  });

  const [playerName, setPlayerName] = useState('');
  const [selectedPlayer, setSelectedPlayer] = useState<MinecraftPlayer | null>(null);
  const [feedback, setFeedback] = useState<{kind: 'success' | 'error', text: string} | null>(null);

  const displayFeedback = (kind: 'success' | 'error', text: string) => {
    setFeedback({ kind, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  const confirmExecute = (cmd: string, name: string) => {
    Alert.alert(
      `Confirm Command`,
      `Are you sure you want to execute '${cmd}' on ${name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          style: cmd === 'ban' || cmd === 'kick' || cmd === 'kill' || cmd === 'deop' ? 'destructive' : 'default',
          onPress: () => {
            const res = sendCommand(`${cmd} ${name}`);
            if (res.ok) {
              displayFeedback('success', `Sent '${cmd}' for ${name}`);
            } else {
              displayFeedback('error', res.reason ?? 'Failed to send command.');
            }
            setSelectedPlayer(null);
          },
        },
      ]
    );
  };

  const execute = (cmd: string) => {
    if (!playerName.trim()) return;
    confirmExecute(cmd, playerName.trim());
  };

  const executeSpecific = (cmd: string, name: string) => {
    confirmExecute(cmd, name);
  };

  return (
    <Screen>
      <ScreenScrollView>
        <Card style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>Quick Commands</Text>
            <Text style={styles.description}>
              These action buttons act as a front for console commands. They are sent directly to the server console. Depending on your game server, some commands may not exist.
            </Text>
          </View>

          {feedback && (
            <Card style={feedback.kind === 'error' ? styles.feedbackError : styles.feedbackSuccess}>
              <Text style={feedback.kind === 'error' ? styles.feedbackErrorText : styles.feedbackSuccessText}>
                {feedback.text}
              </Text>
            </Card>
          )}

          {isLoading ? (
            <View>
              <SectionHeader title="Online Players" />
              <ScrollView 
                horizontal 
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.avatarScroll}
              >
                {[1, 2, 3, 4, 5].map((key) => (
                  <View key={key} style={styles.skeletonChip}>
                    <View style={styles.skeletonAvatar} />
                    <View style={styles.skeletonText} />
                  </View>
                ))}
              </ScrollView>
            </View>
          ) : players.length > 0 ? (
            <View>
              <SectionHeader title={`Online Players (${players.length})`} />
              <ScrollView 
                horizontal 
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.avatarScroll}
              >
                {players.map(p => (
                  <Pressable 
                    key={p.uuid} 
                    style={styles.playerChip}
                    onPress={() => setSelectedPlayer(p)}
                  >
                    <Image 
                      source={{ uri: `https://crafatar.com/avatars/${p.uuid}?size=128&overlay` }} 
                      style={styles.avatarImage} 
                    />
                    <Text style={styles.playerName} numberOfLines={1}>{p.name}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}

          <TextInput
            accessibilityLabel="Player name"
            autoCapitalize="none"
            autoCorrect={false}
            onChangeText={setPlayerName}
            placeholder="Enter player name..."
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            value={playerName}
          />

          <SectionHeader title="Moderation" />
          <View style={styles.buttonGrid}>
            <Button
              disabled={!playerName.trim()}
              label="Kick"
              onPress={() => execute('kick')}
              style={styles.actionButton}
              variant="secondary"
            />
            <Button
              disabled={!playerName.trim()}
              label="Ban"
              onPress={() => execute('ban')}
              style={styles.actionButton}
              variant="danger"
            />
            <Button
              disabled={!playerName.trim()}
              label="Pardon (Unban)"
              onPress={() => execute('pardon')}
              style={styles.actionButton}
              variant="secondary"
            />
          </View>

          <SectionHeader title="Administration" />
          <View style={styles.buttonGrid}>
            <Button
              disabled={!playerName.trim()}
              label="Op (Admin)"
              onPress={() => execute('op')}
              style={styles.actionButton}
              variant="primary"
            />
            <Button
              disabled={!playerName.trim()}
              label="Deop"
              onPress={() => execute('deop')}
              style={styles.actionButton}
              variant="secondary"
            />
            <Button
              disabled={!playerName.trim()}
              label="Kill"
              onPress={() => execute('kill')}
              style={styles.actionButton}
              variant="danger"
            />
          </View>
          
          <SectionHeader title="Misc" />
          <View style={styles.buttonGrid}>
            <Button
              disabled={!playerName.trim()}
              label="Heal"
              onPress={() => execute('heal')}
              style={styles.actionButton}
              variant="secondary"
            />
            <Button
              disabled={!playerName.trim()}
              label="Clear Inv"
              onPress={() => execute('clear')}
              style={styles.actionButton}
              variant="secondary"
            />
          </View>
        </Card>
      </ScreenScrollView>

      <Modal
        animationType="fade"
        onRequestClose={() => setSelectedPlayer(null)}
        transparent
        visible={selectedPlayer !== null}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setSelectedPlayer(null)}>
          <Pressable
            accessibilityViewIsModal
            onPress={(event) => event.stopPropagation()}
            style={styles.modalCard}
          >
            {selectedPlayer && (
              <>
                <View style={styles.modalHeader}>
                  <Image 
                    source={{ uri: `https://crafatar.com/avatars/${selectedPlayer.uuid}?size=256&overlay` }} 
                    style={styles.modalAvatar} 
                  />
                  <Text style={styles.modalTitle}>{selectedPlayer.name}</Text>
                </View>
                
                <View style={styles.buttonGrid}>
                  <Button
                    fullWidth={false}
                    label="Kick"
                    onPress={() => executeSpecific('kick', selectedPlayer.name)}
                    style={styles.actionButton}
                    variant="secondary"
                  />
                  <Button
                    fullWidth={false}
                    label="Ban"
                    onPress={() => executeSpecific('ban', selectedPlayer.name)}
                    style={styles.actionButton}
                    variant="danger"
                  />
                  <Button
                    fullWidth={false}
                    label="Op"
                    onPress={() => executeSpecific('op', selectedPlayer.name)}
                    style={styles.actionButton}
                    variant="primary"
                  />
                  <Button
                    fullWidth={false}
                    label="Deop"
                    onPress={() => executeSpecific('deop', selectedPlayer.name)}
                    style={styles.actionButton}
                    variant="secondary"
                  />
                  <Button
                    fullWidth={false}
                    label="Kill"
                    onPress={() => executeSpecific('kill', selectedPlayer.name)}
                    style={styles.actionButton}
                    variant="danger"
                  />
                  <Button
                    fullWidth={false}
                    label="Heal"
                    onPress={() => executeSpecific('heal', selectedPlayer.name)}
                    style={styles.actionButton}
                    variant="secondary"
                  />
                </View>

                <Button
                  fullWidth={true}
                  label="Cancel"
                  onPress={() => setSelectedPlayer(null)}
                  variant="ghost"
                />
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  skeletonChip: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.md,
    padding: spacing.sm,
    alignItems: 'center',
    width: 80,
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    opacity: 0.5,
  },
  skeletonAvatar: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: colors.borderStrong,
  },
  skeletonText: {
    width: 60,
    height: 12,
    borderRadius: radii.sm,
    backgroundColor: colors.borderStrong,
    marginTop: 2,
  },
  feedbackSuccess: {
    backgroundColor: 'rgba(54, 197, 163, 0.1)',
    borderColor: colors.success,
    padding: spacing.md,
  },
  feedbackError: {
    backgroundColor: 'rgba(235, 87, 87, 0.1)',
    borderColor: colors.danger,
    padding: spacing.md,
  },
  feedbackSuccessText: {
    color: colors.success,
    fontSize: 14,
    fontWeight: '600',
  },
  feedbackErrorText: {
    color: colors.danger,
    fontSize: 14,
    fontWeight: '600',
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
  input: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.borderStrong,
    borderCurve: 'continuous',
    borderRadius: radii.sm,
    borderWidth: 1,
    color: colors.text,
    fontSize: 16,
    minHeight: 56,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.sm,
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
  avatarScroll: {
    gap: spacing.md,
    paddingBottom: spacing.sm,
  },
  playerChip: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.md,
    padding: spacing.sm,
    alignItems: 'center',
    width: 80,
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  avatarImage: {
    width: 48,
    height: 48,
    borderRadius: 8,
  },
  playerName: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  modalBackdrop: {
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.72)',
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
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
  modalHeader: {
    alignItems: 'center',
    gap: spacing.md,
  },
  modalAvatar: {
    width: 80,
    height: 80,
    borderRadius: radii.sm,
  },
  modalTitle: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '700',
  },
});
