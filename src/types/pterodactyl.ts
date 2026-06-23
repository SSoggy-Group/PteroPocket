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
}
// TODO: Complete implementation of src/types/pterodactyl.ts