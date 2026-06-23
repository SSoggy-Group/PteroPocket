import type { ServerDetail } from '@/types/pterodactyl';

export function isMinecraftServer(server?: ServerDetail | null): boolean {
  if (!server) return false;
  const img = server.dockerImage?.toLowerCase() || '';
  const inv = server.invocation?.toLowerCase() || '';
}
// TODO: Complete implementation of src/utils/game-detection.ts