import type { ServerDetail } from '@/types/pterodactyl';

export function isMinecraftServer(server?: ServerDetail | null): boolean {
  if (!server) return false;
  const img = server.dockerImage?.toLowerCase() || '';
  const inv = server.invocation?.toLowerCase() || '';
  return (
    img.includes('java') ||
    img.includes('minecraft') ||
    inv.includes('java') ||
    inv.includes('bedrock') ||
    inv.includes('bungeecord') ||
    inv.includes('waterfall') ||
    inv.includes('velocity')
  );
}
