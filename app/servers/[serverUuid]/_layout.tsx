import { useRouter } from 'expo-router';
import { Stack } from 'expo-router/stack';

import { HeaderBackButton } from '@/components';
import { colors } from '@/theme/colors';

export default function ServerLayout() {
  const router = useRouter();
  const goBackToServers = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/servers');
  };

  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: colors.canvas },
        headerStyle: { backgroundColor: colors.canvas },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          title: 'Overview',
          headerLeft: () => <HeaderBackButton onPress={goBackToServers} />,
        }}
      />
      <Stack.Screen name="console" options={{ title: 'Console' }} />
      <Stack.Screen name="files" options={{ title: 'Files' }} />
      <Stack.Screen name="file-editor" options={{ title: 'File editor' }} />
      <Stack.Screen name="backups" options={{ title: 'Backups' }} />
      <Stack.Screen name="startup" options={{ title: 'Startup' }} />
      <Stack.Screen name="activity" options={{ title: 'Activity' }} />
      <Stack.Screen name="players" options={{ title: 'Players' }} />
      <Stack.Screen name="world" options={{ title: 'World' }} />
      <Stack.Screen name="server-admin" options={{ title: 'Server Admin' }} />
    </Stack>
  );
}
