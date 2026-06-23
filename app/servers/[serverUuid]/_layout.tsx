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
}}}
// TODO: Complete implementation of app/servers/[serverUuid]/_layout.tsx