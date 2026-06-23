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

// TODO: Complete implementation of src/api/startup.ts