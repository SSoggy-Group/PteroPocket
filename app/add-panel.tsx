import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
import { PterodactylClient } from '@/api/client';
import { apiErrorMessage } from '@/api/errors';
import { getServers } from '@/api/pterodactyl';
import { usePanelSession } from '@/auth/panel-session';
import {
import { colors, spacing } from '@/theme/colors';
import type { PanelCredentials, PanelFormValues } from '@/types/panel';
import {
import { redactSensitive } from '@/utils/redact';
  KeyboardAvoidingView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

  Button,
  Card,
  ErrorNotice,
  Screen,
  ScreenScrollView,
  TextField,
} from '@/components';
  normalizePanelUrl,
  PanelInputError,
  validateClientApiKey,
} from '@/utils/panel-url';

const initialValues: PanelFormValues = {
  panelName: '',
  panelUrl: '',
  apiKey: '',
};

export default function AddPanelScreen() {
  const router = useRouter();
  const { saveCredentials } = usePanelSession();
  const [values, setValues] = useState(initialValues);
  const [warning, setWarning] = useState<string | null>(null);

  const hostPreview = useMemo(() => {
    try {
      return normalizePanelUrl(values.panelUrl).url;
    } catch {
      return null;
    }
  }, [values.panelUrl]);

  const mutation = useMutation({
    mutationFn: async () => {
      const normalized = normalizePanelUrl(values.panelUrl);
      const keyValidation = validateClientApiKey(values.apiKey);
      const panelName =
        values.panelName.trim() || new URL(normalized.url).hostname;
      const credentials: PanelCredentials = {
        panelName,
        panelUrl: normalized.url,
        apiKey: values.apiKey.trim(),
        savedAt: new Date().toISOString(),
      };

      setWarning(
        [normalized.warning, keyValidation.warning].filter(Boolean).join(' ') ||
          null,
      );

      const page = await getServers(new PterodactylClient(credentials));
      await saveCredentials(credentials);
      return page;
    },
    onSuccess: () => {
      setValues(initialValues);
      router.replace('/servers');
    },
  });

  const errorMessage = mutation.error
    ? redactSensitive(apiErrorMessage(mutation.error), [values.apiKey])
    : null;

}
// TODO: Complete implementation of app/add-panel.tsx