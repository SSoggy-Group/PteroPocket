import { PterodactylClient } from '@/api/client';
import { PterodactylApiError } from '@/api/errors';
import type {
  FractalList,
  FractalResource,
  StartupConfig,
  StartupVariable,
  StartupVariableAttributes,
} from '@/types/pterodactyl';

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function malformed(message: string): never {
  throw new PterodactylApiError(message, 'malformed-response');
}

function normalizeVariable(
  attributes: StartupVariableAttributes,
): StartupVariable {
  return {
    name: attributes.name,
    description: attributes.description,
    environmentKey: attributes.env_variable,
    defaultValue: attributes.default_value,
    serverValue: attributes.server_value,
    isEditable: attributes.is_editable,
    rules: attributes.rules,
  };
}

function parseVariable(value: unknown): StartupVariable {
  if (
    !isRecord(value) ||
    !isRecord(value.attributes) ||
    typeof value.attributes.name !== 'string' ||
    typeof value.attributes.env_variable !== 'string' ||
    typeof value.attributes.server_value !== 'string'
  ) {
    malformed('Panel returned invalid startup variable.');
  }
  return normalizeVariable(
    value.attributes as unknown as StartupVariableAttributes,
  );
}

export async function getStartupConfig(
  client: PterodactylClient,
  serverUuid: string,
): Promise<StartupConfig> {
  const response = await client.get<unknown>(
    `/servers/${encodeURIComponent(serverUuid)}/startup`,
  );
  if (!isRecord(response) || !Array.isArray(response.data)) {
    malformed('Panel returned invalid startup configuration.');
  }
  const typed = response as unknown as FractalList<StartupVariableAttributes> & {
    meta?: {
      startup_command?: string;
      raw_startup_command?: string;
      docker_images?: Record<string, string>;
    };
  };
  return {
    variables: typed.data.map(parseVariable),
    startupCommand: typed.meta?.startup_command ?? '',
    rawStartupCommand: typed.meta?.raw_startup_command ?? '',
    dockerImages: isRecord(typed.meta?.docker_images)
      ? (typed.meta?.docker_images as Record<string, string>)
      : {},
  };
}

export async function updateStartupVariable(
  client: PterodactylClient,
  serverUuid: string,
  key: string,
  value: string,
): Promise<StartupVariable> {
  const response = await client.put<unknown>(
    `/servers/${encodeURIComponent(serverUuid)}/startup/variable`,
    { key, value },
  );
  return parseVariable(
    response as unknown as FractalResource<StartupVariableAttributes>,
  );
}
