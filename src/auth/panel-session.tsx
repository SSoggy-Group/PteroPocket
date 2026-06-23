import {
import {
import type { PanelCredentials } from '@/types/panel';
  createContext,
  type PropsWithChildren,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';

  clearPanelCredentials,
  loadPanelCredentials,
  savePanelCredentials,
} from '@/auth/credential-store';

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
}}}
// TODO: Complete implementation of src/auth/panel-session.tsx