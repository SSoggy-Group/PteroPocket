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
  const full = `${first} ${last}`.trim();
  if (full) return full;
  return typeof attributes.username === 'string' ? attributes.username : null;
}

function normalizeActivity(value: unknown): ActivityLogEntry {
  if (
    !isRecord(value) ||
    !isRecord(value.attributes) ||
    typeof value.attributes.id !== 'string' ||
    typeof value.attributes.event !== 'string' ||
    typeof value.attributes.timestamp !== 'string'
  ) {
    malformed('Panel returned invalid activity record.');
  }
  const attributes = value.attributes as unknown as ActivityAttributes;
  return {
    id: attributes.id,
    event: attributes.event,
    isApi: attributes.is_api === true,
    ip: typeof attributes.ip === 'string' ? attributes.ip : null,
    description:
      typeof attributes.description === 'string'
        ? attributes.description
        : null,
    properties: isRecord(attributes.properties) ? attributes.properties : {},
    hasAdditionalMetadata: attributes.has_additional_metadata === true,
    timestamp: attributes.timestamp,
    actorName: actorName(value),
  };
}

export async function listActivity(
  client: PterodactylClient,
  serverUuid: string,
  page = 1,
  eventFilter = '',
): Promise<ActivityPage> {
  const query = new URLSearchParams({
    page: String(page),
    per_page: '50',
    sort: '-timestamp',
    include: 'actor',
  });
  if (eventFilter.trim()) query.set('filter[event]', eventFilter.trim());
  const response = await client.get<unknown>(
    `/servers/${encodeURIComponent(serverUuid)}/activity?${query.toString()}`,
  );
  if (!isRecord(response) || !Array.isArray(response.data)) {
    malformed('Panel returned invalid activity list.');
  }
  const typed = response as unknown as FractalList<ActivityAttributes>;
  const entries = response.data.map(normalizeActivity);
  return {
    entries,
    total: typed.meta?.pagination?.total ?? entries.length,
    currentPage: typed.meta?.pagination?.current_page ?? page,
    totalPages: typed.meta?.pagination?.total_pages ?? 1,
  };
}
