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

export function canSendPower(
  server: ServerDetail,
  signal: PowerSignal,
): boolean {
  return hasPermission(server, powerPermission(signal));
}

export interface PowerAvailability {
  allowed: boolean;
  reason: string | null;
}

export function powerAvailability(
  server: ServerDetail,
  state: ProcessState | null,
  signal: PowerSignal,
  mutationPending = false,
): PowerAvailability {
  if (mutationPending) {
    return { allowed: false, reason: 'Another power action is pending' };
  }
  if (!canSendPower(server, signal)) {
    return {
      allowed: false,
      reason: `Missing ${powerPermission(signal)} permission`,
    };
  }
  if (server.isSuspended) {
    return { allowed: false, reason: 'Server is suspended' };
  }
  if (server.isInstalling || server.isTransferring) {
    return { allowed: false, reason: 'Server is not ready for power actions' };
  }
  if (signal === 'start' && (state === 'running' || state === 'starting')) {
    return { allowed: false, reason: 'Server is already running' };
  }
  if (
    (signal === 'stop' || signal === 'kill') &&
    (state === 'offline' || state === null)
  ) {
    return { allowed: false, reason: 'Server is offline' };
  }
  if (state === 'starting' || state === 'stopping') {
    return { allowed: false, reason: `Server is ${state}` };
  }
  return { allowed: true, reason: null };
}
