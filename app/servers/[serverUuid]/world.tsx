import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { usePanelSession } from '@/auth/panel-session';
import { Button, Card, Screen, ScreenScrollView, SectionHeader } from '@/components';
import { useConsoleConnection } from '@/features/console/use-console-connection';
import { colors, spacing } from '@/theme/colors';


export default function WorldScreen() {
  const { serverUuid = '' } = useLocalSearchParams<{ serverUuid: string }>();
  const { credentials } = usePanelSession();
  
  const { sendCommand } = useConsoleConnection({
    credentials,
    enabled: true,
    serverUuid,
  });

  const execute = (cmd: string) => {
    sendCommand(cmd);
  };

  return (
    <Screen>
      <ScreenScrollView>
        <Card style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>World & Environment</Text>
            <Text style={styles.description}>
              These action buttons instantly control the in-game world state. They are mapped to standard Minecraft commands.
            </Text>
          </View>

          <SectionHeader title="Time Controls" />
          <View style={styles.buttonGrid}>
            <Button
              label="Day"
              onPress={() => execute('time set day')}
              style={styles.actionButton}
              variant="secondary"
            />
            <Button
              label="Noon"
              onPress={() => execute('time set noon')}
              style={styles.actionButton}
              variant="secondary"
            />
            <Button
              label="Night"
              onPress={() => execute('time set night')}
              style={styles.actionButton}
              variant="secondary"
            />
            <Button
              label="Midnight"
              onPress={() => execute('time set midnight')}
              style={styles.actionButton}
              variant="secondary"
            />
          </View>

          <SectionHeader title="Weather Controls" />
}
// TODO: Complete implementation of app/servers/[serverUuid]/world.tsx