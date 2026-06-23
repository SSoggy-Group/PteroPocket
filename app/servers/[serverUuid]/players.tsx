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
}
// TODO: Complete implementation of app/servers/[serverUuid]/players.tsx