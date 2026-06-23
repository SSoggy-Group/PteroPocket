import { useQuery } from '@tanstack/react-query';

export interface MinecraftPlayer {
  name: string;
  uuid: string;
}

interface McSrvStatResponse {
  online: boolean;
  players?: {
    online: number;
    max: number;
    list?: MinecraftPlayer[];
  };
}

export function useMinecraftPlayers(ip?: string | null, port?: number | null) {
  return useQuery({
    queryKey: ['minecraft-players', ip, port],
    queryFn: async (): Promise<MinecraftPlayer[]> => {
      if (!ip || !port) return [];
      
      try {
        const res = await fetch(`https://api.mcsrvstat.us/3/${ip}:${port}`);
        if (!res.ok) {
          return [];
        }
        
        const data: McSrvStatResponse = await res.json();
        
        if (!data.online || !data.players?.list) {
          return [];
        }
        
        return data.players.list;
      } catch (err) {
        // Silently fail if not a Minecraft server
        return [];
      }
    },
    enabled: !!ip && !!port,
    refetchInterval: 10000, // Refresh every 10 seconds
  });
}
