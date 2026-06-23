import * as SecureStore from 'expo-secure-store';

import type { PanelCredentials } from '@/types/panel';
import { PterodactylApiError } from '@/api/errors';

const CREDENTIAL_KEY = 'pteropocket.panel.primary.credentials';
const KEYCHAIN_SERVICE = 'app.pteropocket.credentials';

const secureStoreOptions: SecureStore.SecureStoreOptions = {
  keychainService: KEYCHAIN_SERVICE,
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

async function requireSecureStore(): Promise<void> {
  const available = await SecureStore.isAvailableAsync();
  if (!available) {
    throw new PterodactylApiError(
      'Secure credential storage is unavailable on this platform.',
      'unknown',
    );
  }
}

function isPanelCredentials(value: unknown): value is PanelCredentials {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const record = value as Record<string, unknown>;
  return (
    typeof record.panelName === 'string' &&
    typeof record.panelUrl === 'string' &&
    typeof record.apiKey === 'string' &&
    typeof record.savedAt === 'string'
  );
}

export async function loadPanelCredentials(): Promise<PanelCredentials | null> {
  const available = await SecureStore.isAvailableAsync();
  if (!available) {
    return null;
  }

  const raw = await SecureStore.getItemAsync(CREDENTIAL_KEY, secureStoreOptions);
  if (!raw) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (isPanelCredentials(parsed)) {
      return parsed;
    }
  } catch {
    // Invalid local data is removed below. Never expose its content.
  }

  await SecureStore.deleteItemAsync(CREDENTIAL_KEY, secureStoreOptions);
  return null;
}

export async function savePanelCredentials(
  credentials: PanelCredentials,
): Promise<void> {
  await requireSecureStore();
  await SecureStore.setItemAsync(
    CREDENTIAL_KEY,
    JSON.stringify(credentials),
    secureStoreOptions,
  );
}

export async function clearPanelCredentials(): Promise<void> {
  const available = await SecureStore.isAvailableAsync();
  if (!available) {
    return;
  }

  await SecureStore.deleteItemAsync(CREDENTIAL_KEY, secureStoreOptions);
}
