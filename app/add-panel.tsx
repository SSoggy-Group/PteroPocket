import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { PterodactylClient } from '@/api/client';
import { apiErrorMessage } from '@/api/errors';
import { getServers } from '@/api/pterodactyl';
import { usePanelSession } from '@/auth/panel-session';
import {
  Button,
  Card,
  ErrorNotice,
  Screen,
  ScreenScrollView,
  TextField,
} from '@/components';
import { colors, spacing } from '@/theme/colors';
import type { PanelCredentials, PanelFormValues } from '@/types/panel';
import {
  normalizePanelUrl,
  PanelInputError,
  validateClientApiKey,
} from '@/utils/panel-url';
import { redactSensitive } from '@/utils/redact';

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

  const updateValue = (key: keyof PanelFormValues, value: string) => {
    setValues((current) => ({ ...current, [key]: value }));
    mutation.reset();
    setWarning(null);
  };

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScreenScrollView>
          <View style={styles.intro}>
            <Text style={styles.heading}>Connect panel</Text>
            <Text selectable style={styles.description}>
              PteroPocket tests GET /api/client before saving anything. API key
              remains in secure device storage.
            </Text>
          </View>

          {errorMessage ? (
            <ErrorNotice
              title={
                mutation.error instanceof PanelInputError
                  ? 'Check panel details'
                  : 'Connection test failed'
              }
              message={errorMessage}
            />
          ) : null}

          {warning ? (
            <Card style={styles.warningCard}>
              <Text selectable style={styles.warningText}>
                {warning}
              </Text>
            </Card>
          ) : null}

          <Card>
            <TextField
              autoCapitalize="words"
              autoComplete="off"
              label="Panel name"
              onChangeText={(value) => updateValue('panelName', value)}
              placeholder="Home panel"
              value={values.panelName}
            />
            <TextField
              autoCapitalize="none"
              autoComplete="url"
              keyboardType="url"
              label="Panel URL"
              onChangeText={(value) => updateValue('panelUrl', value)}
              placeholder="https://panel.example.com"
              required
              value={values.panelUrl}
            />
            <TextField
              autoCapitalize="none"
              autoComplete="off"
              label="Client API key"
              onChangeText={(value) => updateValue('apiKey', value)}
              placeholder="ptlc_…"
              required
              secureTextEntry
              value={values.apiKey}
            />
          </Card>

          {hostPreview ? (
            <Text selectable style={styles.hostPreview}>
              Request target: {hostPreview}/api/client
            </Text>
          ) : null}

          <Button
            label="Test & save connection"
            loading={mutation.isPending}
            loadingLabel="Testing panel…"
            onPress={() => mutation.mutate()}
          />

          <Text selectable style={styles.securityNote}>
            Use Client API key, usually starting with ptlc_. Application/Admin
            keys are rejected.
          </Text>
        </ScreenScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  description: {
    color: colors.textSecondary,
    fontSize: 15,
    lineHeight: 22,
  },
  flex: {
    flex: 1,
  },
  heading: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '700',
  },
  hostPreview: {
    color: colors.textMuted,
    fontFamily: 'monospace',
    fontSize: 12,
    lineHeight: 18,
  },
  intro: {
    gap: spacing.sm,
  },
  securityNote: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  warningCard: {
    borderColor: colors.warning,
  },
  warningText: {
    color: colors.warning,
    fontSize: 13,
    lineHeight: 19,
  },
});
