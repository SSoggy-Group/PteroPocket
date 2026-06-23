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

// TODO: Complete implementation of src/hooks/use-minecraft-players.ts