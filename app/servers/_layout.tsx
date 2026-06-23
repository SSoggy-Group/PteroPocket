import { Stack } from 'expo-router/stack';
import { colors } from '@/theme/colors';


export default function ServersLayout() {
  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: colors.canvas },
}}}
// TODO: Complete implementation of app/servers/_layout.tsx