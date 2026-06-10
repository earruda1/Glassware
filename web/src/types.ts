// Mirrors server/src/core/types.ts — the manifest shapes the entire UI.

export type FieldType =
  | 'string'
  | 'text'
  | 'number'
  | 'currency'
  | 'boolean'
  | 'select'
  | 'date';

export interface FieldSchema {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: string[];
  readonly?: boolean;
  inTable?: boolean;
  badgeColors?: Record<string, string>;
  placeholder?: string;
  defaultValue?: unknown;
}

export interface ActionSchema {
  key: string;
  label: string;
  description?: string;
  variant?: 'default' | 'success' | 'danger';
  params?: FieldSchema[];
  visibleWhen?: { field: string; in: unknown[] };
}

export interface ResourceSchema {
  key: string;
  label: string;
  singular: string;
  icon: string;
  description?: string;
  fields: FieldSchema[];
  actions?: ActionSchema[];
  creatable?: boolean;
  editable?: boolean;
  deletable?: boolean;
}

export interface ConnectorManifest {
  id: string;
  name: string;
  vendor: string;
  category: string;
  color: string;
  icon: string;
  description: string;
  resources: ResourceSchema[];
}

export interface RecordData {
  id: string;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

export interface ActionResult {
  message: string;
  record?: RecordData;
}

// ---------- Multi-tenant types ----------

export type Role = 'admin' | 'operator' | 'viewer';

export interface Session {
  user: { id: string; email: string; name: string };
  tenant: { id: string; name: string };
  role: Role;
}

export interface Connection {
  id: string;
  name: string;
  connectorId: string;
  manifest: ConnectorManifest;
}

export interface Member {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface DashboardStat {
  label: string;
  value: number;
  format: 'count' | 'sum';
}

export interface DashboardConnector {
  connectionId: string;
  connectorId: string;
  name: string;
  color: string;
  icon: string;
  category: string;
  description: string;
  stats: DashboardStat[];
}

export interface ActivityEntry {
  id: number;
  time: string;
  connectionId: string;
  connectorName: string;
  connectorColor: string;
  connectorIcon: string;
  resource: string;
  recordId: string;
  message: string;
}

export interface DashboardData {
  connectors: DashboardConnector[];
  activity: ActivityEntry[];
}

export interface SearchResult {
  connectionId: string;
  connectorName: string;
  connectorColor: string;
  connectorIcon: string;
  resource: string;
  resourceLabel: string;
  record: RecordData;
  title: string;
}
