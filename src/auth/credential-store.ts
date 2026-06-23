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
}
// TODO: Complete implementation of src/auth/credential-store.ts