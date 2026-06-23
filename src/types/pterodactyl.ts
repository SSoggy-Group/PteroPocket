export interface FractalResource<TAttributes> {
  object: string;
  attributes: TAttributes;
  meta?: {
    is_server_owner?: boolean;
    user_permissions?: string[];
    [key: string]: unknown;
  };
}

export interface FractalList<TAttributes> {
  object: 'list';
  data: FractalResource<TAttributes>[];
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

export interface ServerAttributes {
  server_owner?: boolean;
  identifier: string;
  server_identifier?: string;
  __deprecated_uuid_short?: string;
  uuid: string;
  name: string;
  description?: string | null;
  node?: string;
  status?: string | null;
  is_suspended?: boolean;
  is_installing?: boolean;
  is_transferring?: boolean;
  is_node_under_maintenance?: boolean;
  sftp_details?: {
    ip?: string;
    port?: number;
  };
  limits?: {
    memory?: number;
    swap?: number;
    disk?: number;
    io?: number;
    cpu?: number;
    threads?: string | null;
    oom_disabled?: boolean;
  };
  feature_limits?: {
    databases?: number;
    allocations?: number;
    backups?: number;
  };
  invocation?: string;
  docker_image?: string;
  egg_features?: string[];
  relationships?: {
    allocations?: FractalList<AllocationAttributes>;
  };
}

export interface ServerSummary {
  uuid: string;
  identifier: string;
  serverIdentifier: string | null;
  name: string;
  description: string | null;
  node: string | null;
  status: string | null;
  isSuspended: boolean;
  isInstalling: boolean;
  isTransferring: boolean;
  isNodeUnderMaintenance: boolean;
  permissionsCount: number | null;
}

export interface ServerPage {
  servers: ServerSummary[];
  total: number;
  currentPage: number;
  totalPages: number;
}

export interface AllocationAttributes {
  id: number;
  ip: string;
  ip_alias?: string | null;
  port: number;
  notes?: string | null;
  is_default?: boolean;
}

export interface ServerAllocation {
  id: number;
  ip: string;
  alias: string | null;
  port: number;
  notes: string | null;
  isPrimary: boolean;
}

export interface ServerLimits {
  memoryMiB: number;
  swapMiB: number;
  diskMiB: number;
  ioWeight: number;
  cpuPercent: number;
  threads: string | null;
  oomDisabled: boolean;
}

export interface ServerFeatureLimits {
  databases: number;
  allocations: number;
  backups: number;
}

export interface ServerDetail extends ServerSummary {
  isOwner: boolean;
  permissions: string[];
  allocations: ServerAllocation[];
  primaryAllocation: ServerAllocation | null;
  sftpHost: string | null;
  sftpPort: number | null;
  limits: ServerLimits;
  featureLimits: ServerFeatureLimits;
  invocation: string | null;
  dockerImage: string | null;
  eggFeatures: string[];
}

export type ProcessState = 'offline' | 'starting' | 'running' | 'stopping';

export interface ResourceAttributes {
  current_state?: string;
  is_suspended?: boolean;
  resources?: {
    memory_bytes?: number;
    cpu_absolute?: number;
    disk_bytes?: number;
    network_rx_bytes?: number;
    network_tx_bytes?: number;
    uptime?: number;
  };
}

export interface ResourceStats {
  state: ProcessState;
  isSuspended: boolean;
  memoryBytes: number;
  cpuAbsolutePercent: number;
  diskBytes: number;
  networkRxBytes: number;
  networkTxBytes: number;
  uptimeMs: number;
  receivedAt: string;
}

export type PowerSignal = 'start' | 'stop' | 'restart' | 'kill';

export interface WebSocketCredentialsResponse {
  data: {
    token: string;
    socket: string;
  };
}

export interface FileAttributes {
  name: string;
  mode?: string;
  mode_bits?: string;
  size?: number;
  is_file?: boolean;
  is_symlink?: boolean;
  mimetype?: string;
  created_at?: string;
  modified_at?: string;
}

export interface FileEntry {
  path: string;
  parentPath: string;
  name: string;
  size: number;
  isFile: boolean;
  isSymlink: boolean;
  mimeType: string;
  mode: string;
  modeBits: string;
  createdAt: string | null;
  modifiedAt: string | null;
  isArchive: boolean;
  isLikelyEditable: boolean;
}

export interface SignedUrlResponse {
  object: 'signed_url';
  attributes: {
    url: string;
  };
}

export interface SignedUrlDescription {
  host: string;
  protocol: string;
  path: string;
  hasCredentialQuery: boolean;
}

export interface BackupAttributes {
  uuid: string;
  is_successful: boolean;
  is_locked: boolean;
  name: string;
  ignored_files?: string[];
  checksum?: string | null;
  bytes?: number;
  created_at: string;
  completed_at?: string | null;
}

export interface ServerBackup {
  uuid: string;
  name: string;
  state: 'creating' | 'completed' | 'failed';
  isSuccessful: boolean;
  isLocked: boolean;
  ignoredFiles: string[];
  checksum: string | null;
  sizeBytes: number;
  createdAt: string;
  completedAt: string | null;
}

export interface BackupPage {
  backups: ServerBackup[];
  backupCount: number;
  total: number;
  currentPage: number;
  totalPages: number;
}

export interface StartupVariableAttributes {
  name: string;
  description: string;
  env_variable: string;
  default_value: string;
  server_value: string;
  is_editable: boolean;
  rules: string;
}

export interface StartupVariable {
  name: string;
  description: string;
  environmentKey: string;
  defaultValue: string;
  serverValue: string;
  isEditable: boolean;
  rules: string;
}

export interface StartupConfig {
  variables: StartupVariable[];
  startupCommand: string;
  rawStartupCommand: string;
  dockerImages: Record<string, string>;
}

export interface ActivityActorAttributes {
  username?: string;
  email?: string;
  first_name?: string;
  last_name?: string;
}

export interface ActivityAttributes {
  id: string;
  batch?: string | null;
  event: string;
  is_api: boolean;
  ip?: string | null;
  description?: string | null;
  properties?: Record<string, unknown>;
  has_additional_metadata?: boolean;
  timestamp: string;
}

export interface ActivityLogEntry {
  id: string;
  event: string;
  isApi: boolean;
  ip: string | null;
  description: string | null;
  properties: Record<string, unknown>;
  hasAdditionalMetadata: boolean;
  timestamp: string;
  actorName: string | null;
}

export interface ActivityPage {
  entries: ActivityLogEntry[];
  total: number;
  currentPage: number;
  totalPages: number;
}

export interface WingsMessage {
  event: string;
  args?: string[];
}
