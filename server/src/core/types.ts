/**
 * The connector contract. Everything the UI renders is derived from these
 * types at runtime — the frontend has no app-specific code. A connector is
 * a manifest (what the app looks like: resources, fields, actions) plus a
 * data provider (today an in-memory mock, later a real API client).
 */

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
  /** Allowed values when type === 'select'. */
  options?: string[];
  /** Managed by the system/actions; hidden from create & edit forms. */
  readonly?: boolean;
  /** Show as a column in the generated table view. Defaults to false. */
  inTable?: boolean;
  /** Render value as a colored badge; maps value -> css color. */
  badgeColors?: Record<string, string>;
  placeholder?: string;
  defaultValue?: unknown;
}

export interface ActionParamSchema extends FieldSchema {}

/** A record-level operation beyond CRUD ("Power On", "Send Invoice", ...). */
export interface ActionSchema {
  key: string;
  label: string;
  description?: string;
  variant?: 'default' | 'success' | 'danger';
  /** If set, the UI generates a small form and submits these params. */
  params?: ActionParamSchema[];
  /** Only offer the action when record[field] is one of these values. */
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
  creatable?: boolean; // default true
  editable?: boolean; // default true
  deletable?: boolean; // default true
}

/** A dashboard stat computed server-side from a connector's data. */
export interface StatSchema {
  label: string;
  resource: string;
  format?: 'count' | 'sum';
  sumField?: string;
  filter?: { field: string; equals: unknown };
}

export interface ConnectorManifest {
  id: string;
  name: string;
  vendor: string;
  category: string;
  /** Brand accent color used throughout the generated UI. */
  color: string;
  icon: string;
  description: string;
  resources: ResourceSchema[];
  stats?: StatSchema[];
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

/**
 * Mutation surface handed to action/create hooks so the same connector
 * behavior runs against any storage backend (in-memory or database).
 */
export interface ConnectorOps {
  create(resource: string, data: Record<string, unknown>): Promise<RecordData>;
  /** Mutate state without an activity-log entry (simulated transitions). */
  patch(resource: string, id: string, data: Record<string, unknown>): void;
}

export interface Connector {
  manifest: ConnectorManifest;
  list(resource: string): Promise<RecordData[]>;
  get(resource: string, id: string): Promise<RecordData | undefined>;
  create(resource: string, data: Record<string, unknown>): Promise<RecordData>;
  update(
    resource: string,
    id: string,
    data: Record<string, unknown>
  ): Promise<RecordData>;
  remove(resource: string, id: string): Promise<void>;
  invokeAction(
    resource: string,
    id: string,
    action: string,
    params: Record<string, unknown>
  ): Promise<ActionResult>;
}
