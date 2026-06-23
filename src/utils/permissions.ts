import type {
  PowerSignal,
  ProcessState,
  ServerDetail,
} from '@/types/pterodactyl';

export function hasPermission(
  server: ServerDetail,
  permission: string,
): boolean {
  return server.isOwner || server.permissions.includes(permission);
}

export function powerPermission(signal: PowerSignal): string {
  switch (signal) {
    case 'start':
      return 'control.start';
    case 'restart':
      return 'control.restart';
    case 'stop':
    case 'kill':
      return 'control.stop';
  }
}

// TODO: Complete implementation of src/utils/permissions.ts