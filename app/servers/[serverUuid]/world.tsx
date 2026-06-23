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
          <View style={styles.buttonGrid}>
            <Button
              label="Clear"
              onPress={() => execute('weather clear')}
              style={styles.actionButton}
              variant="primary"
            />
            <Button
              label="Rain"
              onPress={() => execute('weather rain')}
              style={styles.actionButton}
              variant="secondary"
            />
            <Button
              label="Thunder"
              onPress={() => execute('weather thunder')}
              style={styles.actionButton}
              variant="danger"
            />
          </View>

          <SectionHeader title="Difficulty" />
          <View style={styles.buttonGrid}>
            <Button
              label="Peaceful"
              onPress={() => execute('difficulty peaceful')}
              style={styles.actionButton}
              variant="secondary"
            />
            <Button
              label="Easy"
              onPress={() => execute('difficulty easy')}
              style={styles.actionButton}
              variant="secondary"
            />
            <Button
              label="Normal"
              onPress={() => execute('difficulty normal')}
              style={styles.actionButton}
              variant="secondary"
            />
            <Button
              label="Hard"
              onPress={() => execute('difficulty hard')}
              style={styles.actionButton}
              variant="danger"
            />
          </View>
          
          <SectionHeader title="World Save" />
          <View style={styles.buttonGrid}>
            <Button
              label="Save All"
              onPress={() => execute('save-all')}
              style={styles.actionButton}
              variant="primary"
            />
            <Button
              label="Save On"
              onPress={() => execute('save-on')}
              style={styles.actionButton}
              variant="secondary"
            />
            <Button
              label="Save Off"
              onPress={() => execute('save-off')}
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
