import { Stack } from 'expo-router/stack';

import { colors } from '@/theme/colors';

export default function ServersLayout() {
  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: colors.canvas },
        headerStyle: { backgroundColor: colors.canvas },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
        headerLargeTitle: process.env.EXPO_OS === 'ios',
        headerLargeTitleShadowVisible: false,
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Servers' }} />
      <Stack.Screen name="[serverUuid]" options={{ headerShown: false }} />
    </Stack>
  );
}
