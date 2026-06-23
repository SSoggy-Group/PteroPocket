import {
  createContext,
  type PropsWithChildren,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  clearPanelCredentials,
  loadPanelCredentials,
  savePanelCredentials,
} from '@/auth/credential-store';
import type { PanelCredentials } from '@/types/panel';

type SessionStatus = 'loading' | 'ready' | 'error';

interface PanelSessionValue {
  credentials: PanelCredentials | null;
  status: SessionStatus;
  storageError: string | null;
  saveCredentials: (credentials: PanelCredentials) => Promise<void>;
  clearCredentials: () => Promise<void>;
  reloadCredentials: () => Promise<void>;
}

const PanelSessionContext = createContext<PanelSessionValue | null>(null);

export function PanelSessionProvider({ children }: PropsWithChildren) {
  const [credentials, setCredentials] = useState<PanelCredentials | null>(null);
  const [status, setStatus] = useState<SessionStatus>('loading');
  const [storageError, setStorageError] = useState<string | null>(null);

  const reloadCredentials = useCallback(async () => {
    setStatus('loading');
    setStorageError(null);
    try {
      setCredentials(await loadPanelCredentials());
      setStatus('ready');
    } catch {
      setCredentials(null);
      setStorageError('Saved credentials could not be read securely.');
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    let active = true;

    void loadPanelCredentials()
      .then((saved) => {
        if (!active) return;
        setCredentials(saved);
        setStatus('ready');
      })
      .catch(() => {
        if (!active) return;
        setCredentials(null);
        setStorageError('Saved credentials could not be read securely.');
        setStatus('error');
      });

    return () => {
      active = false;
    };
  }, []);

  const saveCredentials = useCallback(
    async (nextCredentials: PanelCredentials) => {
      await savePanelCredentials(nextCredentials);
      setCredentials(nextCredentials);
      setStorageError(null);
      setStatus('ready');
    },
    [],
  );

  const clearCredentials = useCallback(async () => {
    await clearPanelCredentials();
    setCredentials(null);
    setStorageError(null);
    setStatus('ready');
  }, []);

  const value = useMemo(
    () => ({
      credentials,
      status,
      storageError,
      saveCredentials,
      clearCredentials,
      reloadCredentials,
    }),
    [
      clearCredentials,
      credentials,
      reloadCredentials,
      saveCredentials,
      status,
      storageError,
    ],
  );

  return (
    <PanelSessionContext.Provider value={value}>
      {children}
    </PanelSessionContext.Provider>
  );
}

export function usePanelSession(): PanelSessionValue {
  const context = use(PanelSessionContext);
  if (!context) {
    throw new Error('usePanelSession must be used inside PanelSessionProvider.');
  }
  return context;
}
