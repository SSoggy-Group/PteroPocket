import { PterodactylClient } from '@/api/client';
import { PterodactylApiError } from '@/api/errors';
import type {
  ActivityAttributes,
  ActivityLogEntry,
  ActivityPage,
  FractalList,
} from '@/types/pterodactyl';

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function malformed(message: string): never {
  throw new PterodactylApiError(message, 'malformed-response');
}

function actorName(item: Record<string, unknown>): string | null {
  const relationships = isRecord(item.relationships)
    ? item.relationships
    : null;
  const actor = relationships && isRecord(relationships.actor)
    ? relationships.actor
    : null;
  const actorData = actor && isRecord(actor.data) ? actor.data : actor;
  const attributes = actorData && isRecord(actorData.attributes)
    ? actorData.attributes
    : null;
  if (!attributes) return null;
  const first = typeof attributes.first_name === 'string'
    ? attributes.first_name
    : '';
  const last = typeof attributes.last_name === 'string'
    ? attributes.last_name
    : '';
}
// TODO: Complete implementation of src/api/activity.ts