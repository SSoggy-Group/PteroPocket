# PteroPocket Data Model

## Modeling rules

- Keep API DTOs separate from app/domain models.
- Normalize snake_case responses once at API boundary.
- Use full server UUID as stable local key.
- Store dates as ISO strings in cached data; parse for display.
- Use byte counts as numbers. JavaScript safe integer range is sufficient for normal server values, but validate.
- Treat all network data as untrusted.
- Keep secrets, signed URLs, WebSocket tokens, console lines, commands, and file drafts out of normal persisted query cache.
- Prefer discriminated unions over many optional booleans.

## Storage classification

| Data | Storage | Persistence |
|---|---|---|
| Client API key | Secure device storage | Until logout/wipe |
| Panel ID, display name, normalized URL | Non-secret local storage | Until logout/wipe |
| Server/list/backup/activity cache | App cache | Short-lived; clearable |
| User preferences | Non-secret local storage | Until reset |
| WebSocket JWT and signed URLs | Memory only | Current operation |
| Console lines and command history | Memory only by default | Current session |
| Unsaved file draft | Memory; optional protected temporary draft | Until saved/discarded/logout |
| Downloaded temp files | App cache directory | Delete after export or cleanup |

## Branded primitives

Use lightweight branded strings only where confusion creates bugs.

```ts
type PanelId = string & { readonly __brand: 'PanelId' };
type ServerUuid = string & { readonly __brand: 'ServerUuid' };
type BackupUuid = string & { readonly __brand: 'BackupUuid' };
type ISODateString = string & { readonly __brand: 'ISODateString' };
type AbsoluteServerPath = string & { readonly __brand: 'AbsoluteServerPath' };
```

Do not overuse brands for ordinary labels.

## Panel config model

Non-secret panel metadata.

```ts
interface PanelConfig {
  id: PanelId;
  displayName: string;
  baseUrl: string; // Normalized HTTPS URL, no trailing slash.
  hostname: string;
  createdAt: ISODateString;
  updatedAt: ISODateString;
  lastConnectedAt: ISODateString | null;
  compatibility: PanelCompatibility;
}

interface PanelCompatibility {
  testedPanelVersion: string | null;
  websocketOriginStatus:
    | 'untested'
    | 'supported'
    | 'blocked'
    | 'unknown';
  notes: string[];
}
```

MVP stores one `PanelConfig`. Shape allows list later.

Do not store API key inside this model.

## Saved credential model

Secure-store record:

```ts
interface SavedCredential {
  panelId: PanelId;
  clientApiKey: string;
  storedAt: ISODateString;
}
```

Implementation guidance:

- Prefer one secure-store item per panel.
- Keep value small.
- Use stable key such as `pteropocket.panel.<panelId>.clientKey`.
- Metadata can store credential presence, never key preview.
- Do not store last four characters. Even partial identifiers offer little product value.
- Optional `requireAuthentication` can be added as user setting after real-device testing.

## Server model

```ts
type PanelServerStatus =
  | 'installing'
  | 'install_failed'
  | 'reinstall_failed'
  | 'suspended'
  | 'restoring_backup'
  | string
  | null;

type ProcessState = 'offline' | 'starting' | 'running' | 'stopping';

interface Server {
  uuid: ServerUuid;
  routeIdentifier: string;
  legacyShortUuid: string;
  serverIdentifier: string;
  name: string;
  description: string | null;
  nodeName: string;
  isNodeUnderMaintenance: boolean;
  isTransferring: boolean;
  panelStatus: PanelServerStatus;
  primaryAllocation: Allocation | null;
  allocations: Allocation[];
  sftp: {
    host: string;
    port: number;
  };
  limits: ServerLimits;
  featureLimits: ServerFeatureLimits;
  invocation: string;
  dockerImage: string;
  eggFeatures: string[];
  permissions: PermissionSet;
  isOwner: boolean;
}

interface Allocation {
  id: number;
  ip: string;
  alias: string | null;
  port: number;
  notes: string | null;
  isPrimary: boolean;
}

interface ServerLimits {
  memoryMiB: number;
  swapMiB: number;
  diskMiB: number;
  ioWeight: number;
  cpuPercent: number;
  threads: string | null;
  oomDisabled: boolean;
}

interface ServerFeatureLimits {
  databases: number;
  allocations: number;
  backups: number;
}
```

Notes:

- `routeIdentifier` is retained for display/compatibility, but use `uuid` for requests.
- Limit `0` may mean unlimited depending Pterodactyl field. UI helper should express this consistently.
- `panelStatus` and `ProcessState` are separate.

## Resource stats model

Normalize REST and WebSocket into one shape:

```ts
interface ResourceStats {
  serverUuid: ServerUuid;
  state: ProcessState;
  isSuspended: boolean;
  memoryBytes: number;
  memoryLimitBytes: number | null;
  cpuAbsolutePercent: number;
  diskBytes: number;
  networkRxBytes: number;
  networkTxBytes: number;
  uptimeMs: number;
  receivedAt: ISODateString;
  source: 'rest' | 'websocket';
}
```

Rules:

- REST does not include `memory_limit_bytes`; derive from server limit or set null.
- WebSocket stats does not directly include `is_suspended`; preserve known server state or false only when proven.
- Store latest only for MVP.
- Clamp negative values to zero after recording protocol error.
- Reject non-finite numbers.

Derived UI model:

```ts
interface ResourceDisplay {
  cpuLabel: string;
  memoryLabel: string;
  diskLabel: string;
  uptimeLabel: string;
  memoryRatio: number | null;
  diskRatio: number | null;
}
```

Keep formatting out of core model.

## File model

```ts
interface ServerFile {
  path: AbsoluteServerPath;
  parentPath: AbsoluteServerPath;
  name: string;
  mode: string;
  modeBits: string;
  sizeBytes: number;
  kind: 'file' | 'directory';
  isSymlink: boolean;
  mimeType: string;
  createdAt: ISODateString;
  modifiedAt: ISODateString;
  isArchive: boolean;
  isLikelyEditable: boolean;
}
```

Path rules:

- Normalize separators to `/`.
- Ensure absolute path starts with `/`.
- Resolve breadcrumb segments locally without allowing `..` above root.
- Never use path as local filesystem path without separate safe mapping.

File content/draft:

```ts
interface FileDocument {
  serverUuid: ServerUuid;
  path: AbsoluteServerPath;
  content: string;
  loadedModifiedAt: ISODateString | null;
  loadedSizeBytes: number | null;
  loadedAt: ISODateString;
}

interface FileDraft extends FileDocument {
  originalContentHash: string;
  isDirty: boolean;
  saveState: 'idle' | 'checking' | 'saving' | 'saved' | 'conflict' | 'error';
  lastError: AppError | null;
}
```

Hash detects local changes, not remote concurrency. Remote conflict check uses latest directory metadata.

Upload:

```ts
interface FileUpload {
  id: string;
  serverUuid: ServerUuid;
  directory: AbsoluteServerPath;
  fileName: string;
  sizeBytes: number;
  bytesSent: number;
  state: 'queued' | 'uploading' | 'completed' | 'failed' | 'cancelled';
  error: AppError | null;
}
```

Do not store signed upload URL in model.

## Backup model

```ts
type BackupState = 'creating' | 'completed' | 'failed';

interface Backup {
  uuid: BackupUuid;
  serverUuid: ServerUuid;
  name: string;
  state: BackupState;
  isSuccessful: boolean;
  isLocked: boolean;
  ignoredFiles: string[];
  checksum: string | null;
  sizeBytes: number;
  createdAt: ISODateString;
  completedAt: ISODateString | null;
}

interface BackupPage {
  items: Backup[];
  backupCount: number;
  pagination: Pagination;
}
```

Derive `state` at normalizer:

```ts
function deriveBackupState(input: {
  completedAt: string | null;
  isSuccessful: boolean;
}): BackupState {
  if (input.completedAt === null) return 'creating';
  return input.isSuccessful ? 'completed' : 'failed';
}
```

Verify failed/incomplete edge cases on real panel.

Create form:

```ts
interface CreateBackupInput {
  name: string | null;
  ignoredPathsText: string;
  isLocked: boolean;
}
```

## Startup variable model

```ts
interface StartupConfig {
  startupCommand: string;
  rawStartupCommand: string;
  dockerImages: Record<string, string>;
  variables: StartupVariable[];
}

interface StartupVariable {
  name: string;
  description: string;
  environmentKey: string;
  defaultValue: string;
  serverValue: string;
  isEditable: boolean;
  rules: string;
}

interface StartupVariableEdit {
  key: string;
  originalValue: string;
  draftValue: string;
  state: 'idle' | 'saving' | 'saved' | 'error';
  fieldError: string | null;
}
```

Treat all values as sensitive for logging. API does not identify secret variables.

## Activity log model

```ts
interface ActivityLog {
  id: string;
  batch: string | null;
  event: string;
  isApi: boolean;
  ip: string | null;
  description: string | null;
  properties: Record<string, unknown>;
  hasAdditionalMetadata: boolean;
  timestamp: ISODateString;
  actor: ActivityActor | null;
}

interface ActivityActor {
  uuid: string;
  username: string;
  email: string | null;
  imageUrl: string | null;
}

interface ActivityQuery {
  page: number;
  eventFilter: string;
  sort: 'newest' | 'oldest';
}
```

Rules:

- Render `description` when returned.
- Unknown properties use safe key/value inspector.
- Do not display IP when null or `[hidden]`.
- Actor shape must follow actual included user transformer; verify fields before final type.

## Console line model

```ts
type ConsoleLineKind =
  | 'output'
  | 'daemon'
  | 'local'
  | 'error';

interface ConsoleLine {
  id: string;
  serverUuid: ServerUuid;
  sequence: number;
  kind: ConsoleLineKind;
  text: string;
  receivedAt: ISODateString;
  wasTruncated: boolean;
}

interface ConsoleBuffer {
  lines: ConsoleLine[];
  totalBytes: number;
  maxLines: 500 | 1000 | 2000;
  maxBytes: number;
  nextSequence: number;
  isAutoScrollPaused: boolean;
}
```

Rules:

- `receivedAt` is device arrival time, not server timestamp.
- Do not parse commands back out of console.
- Sanitize terminal control sequences before rendering.
- Add lines in batches.
- Drop oldest lines when either limit exceeded.
- Console line IDs are local: `${connectionGeneration}:${sequence}`.

## WebSocket connection state model

```ts
type WebSocketPhase =
  | 'idle'
  | 'requesting-token'
  | 'connecting'
  | 'authenticating'
  | 'connected'
  | 'reconnecting'
  | 'blocked'
  | 'failed'
  | 'closed';

interface WebSocketConnectionState {
  serverUuid: ServerUuid;
  phase: WebSocketPhase;
  generation: number;
  attempt: number;
  authenticatedAt: ISODateString | null;
  tokenExpiresAt: ISODateString | null;
  lastMessageAt: ISODateString | null;
  nextRetryAt: ISODateString | null;
  closeCode: number | null;
  error: AppError | null;
  subscriberCount: number;
}
```

Token and socket object live outside serializable state:

```ts
interface WebSocketRuntime {
  socket: WebSocket | null;
  token: string | null;
  socketUrl: string | null;
  refreshTimer: ReturnType<typeof setTimeout> | null;
  reconnectTimer: ReturnType<typeof setTimeout> | null;
}
```

Never expose runtime object through devtools persistence.

## Error model

```ts
type ErrorCategory =
  | 'invalid-input'
  | 'offline'
  | 'dns'
  | 'tls'
  | 'timeout'
  | 'unauthenticated'
  | 'forbidden'
  | 'not-found'
  | 'conflict'
  | 'validation'
  | 'rate-limited'
  | 'panel-unavailable'
  | 'node-unavailable'
  | 'protocol'
  | 'cancelled'
  | 'unknown';

interface AppError {
  category: ErrorCategory;
  title: string;
  safeMessage: string;
  statusCode: number | null;
  apiCode: string | null;
  sourceField: string | null;
  retryAfterMs: number | null;
  isRetryable: boolean;
  operation:
    | 'connect-panel'
    | 'list-servers'
    | 'load-server'
    | 'load-resources'
    | 'power'
    | 'websocket'
    | 'command'
    | 'files'
    | 'backups'
    | 'startup'
    | 'activity'
    | 'storage';
  redactedDebugId: string;
}
```

Error mapping rules:

- Never store raw request headers.
- Never store raw URL query if signed token may appear.
- Sanitize panel detail before rendering.
- Preserve `source_field` for validation.
- Generate local debug ID for user support.
- Raw exception can remain transient in development only after secret redaction.

## Permission model

```ts
type KnownPermission =
  | 'websocket.connect'
  | 'control.console'
  | 'control.start'
  | 'control.stop'
  | 'control.restart'
  | 'file.read'
  | 'file.read-content'
  | 'file.create'
  | 'file.update'
  | 'file.delete'
  | 'file.archive'
  | 'backup.read'
  | 'backup.create'
  | 'backup.delete'
  | 'backup.download'
  | 'backup.restore'
  | 'startup.read'
  | 'startup.update'
  | 'activity.read'
  | 'settings.reinstall';

interface PermissionSet {
  isOwner: boolean;
  values: ReadonlySet<string>;
}

function can(permissionSet: PermissionSet, permission: KnownPermission): boolean {
  return permissionSet.isOwner || permissionSet.values.has(permission);
}
```

Keep `values` as `string`, not only `KnownPermission`, so newer server permissions are not discarded.

Feature capabilities:

```ts
interface ServerCapabilities {
  canConnectWebSocket: boolean;
  canSendCommand: boolean;
  canStart: boolean;
  canStop: boolean;
  canRestart: boolean;
  canKill: boolean;
  canListFiles: boolean;
  canReadFile: boolean;
  canWriteFile: boolean;
  canRenameFile: boolean;
  canDeleteFile: boolean;
  canArchiveFiles: boolean;
  canListBackups: boolean;
  canCreateBackup: boolean;
  canDownloadBackup: boolean;
  canLockOrDeleteBackup: boolean;
  canReadStartup: boolean;
  canEditStartup: boolean;
  canReadActivity: boolean;
}
```

Derive once through helper. Do not scatter raw permission strings through components.

## Pagination model

```ts
interface Pagination {
  total: number;
  count: number;
  perPage: number;
  currentPage: number;
  totalPages: number;
}

interface Page<T> {
  items: T[];
  pagination: Pagination;
}
```

## Local settings model

```ts
interface AppSettings {
  theme: 'dark' | 'system';
  consoleMaxLines: 500 | 1000 | 2000;
  consoleFontScale: 'small' | 'medium' | 'large';
  consoleAnsiColors: boolean;
  appLockEnabled: boolean;
  appLockTimeoutSeconds: 0 | 30 | 60 | 300;
}
```

Light theme can be added later without changing model.

## DTO boundary

Keep network DTOs close to endpoint implementation:

```ts
interface FractalItem<TAttributes> {
  object: string;
  attributes: TAttributes;
  meta?: Record<string, unknown>;
}

interface FractalList<TAttributes> {
  object: 'list';
  data: Array<FractalItem<TAttributes>>;
  meta?: {
    pagination?: {
      total: number;
      count: number;
      per_page: number;
      current_page: number;
      total_pages: number;
    };
    [key: string]: unknown;
  };
}
```

Runtime validation:

- Validate required top-level fields.
- Default optional arrays safely.
- Reject impossible primitive types.
- Keep schema library decision for Phase 0. Handwritten guards are acceptable if focused; avoid huge schema layer.

## Suggested state ownership

| State | Owner |
|---|---|
| Panel config and auth session | Session provider |
| REST server data | Query cache |
| Selected server UUID | Navigation route |
| WebSocket runtime | Per-server connection service |
| Latest live stats | Connection service/query bridge |
| Console buffer | Console feature store/reducer |
| File draft | File editor screen/reducer |
| Upload queue | Files feature store |
| Dialogs/toasts | Screen-local or shared UI provider |
| Preferences | Settings repository |

Avoid one global store containing every server, file, backup, console line, and modal.

