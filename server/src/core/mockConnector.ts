import type {
  ActionResult,
  Connector,
  ConnectorManifest,
  ConnectorOps,
  RecordData,
  ResourceSchema,
} from './types.js';
import { logActivity } from './activity.js';

export type ActionHandler = (
  record: RecordData,
  params: Record<string, unknown>,
  ops: ConnectorOps
) => ActionResult | Promise<ActionResult>;

export type CreateHook = (record: RecordData, ops: ConnectorOps) => void;

/**
 * A connector definition doubles as an in-memory data provider (used by the
 * standalone build and as the demo-data template) — manifest, seed rows,
 * action handlers, and create hooks. The multi-tenant server executes the
 * same definition against per-tenant database storage via DbConnector.
 */
export class MockConnector implements Connector, ConnectorOps {
  private stores = new Map<string, Map<string, RecordData>>();
  readonly actionHandlers = new Map<string, ActionHandler>();
  readonly createHooks = new Map<string, CreateHook[]>();
  readonly seedRows = new Map<string, Array<Record<string, unknown>>>();

  constructor(public manifest: ConnectorManifest) {
    for (const resource of manifest.resources) {
      this.stores.set(resource.key, new Map());
    }
  }

  seed(resource: string, records: Array<Record<string, unknown>>): this {
    this.seedRows.set(resource, [
      ...(this.seedRows.get(resource) ?? []),
      ...records,
    ]);
    for (const data of records) {
      const now = new Date().toISOString();
      const record: RecordData = {
        id: crypto.randomUUID().slice(0, 8),
        createdAt: now,
        updatedAt: now,
        ...data,
      };
      this.store(resource).set(record.id, record);
    }
    return this;
  }

  onAction(resource: string, action: string, handler: ActionHandler): this {
    this.actionHandlers.set(`${resource}:${action}`, handler);
    return this;
  }

  onCreate(resource: string, hook: CreateHook): this {
    this.createHooks.set(resource, [
      ...(this.createHooks.get(resource) ?? []),
      hook,
    ]);
    return this;
  }

  private store(resource: string): Map<string, RecordData> {
    const store = this.stores.get(resource);
    if (!store) {
      throw new HttpError(404, `Unknown resource '${resource}'`);
    }
    return store;
  }

  async list(resource: string): Promise<RecordData[]> {
    return [...this.store(resource).values()].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }

  async get(resource: string, id: string): Promise<RecordData | undefined> {
    return this.store(resource).get(id);
  }

  async create(
    resource: string,
    data: Record<string, unknown>
  ): Promise<RecordData> {
    const schema = this.resourceSchema(resource);
    const record: RecordData = {
      id: crypto.randomUUID().slice(0, 8),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ...buildRecordData(schema, data),
    };
    this.store(resource).set(record.id, record);
    logActivity(this.manifest, resource, `Created ${schema.singular}`, record);
    for (const hook of this.createHooks.get(resource) ?? []) {
      hook(record, this);
    }
    return record;
  }

  async update(
    resource: string,
    id: string,
    data: Record<string, unknown>
  ): Promise<RecordData> {
    const record = this.store(resource).get(id);
    if (!record) throw new HttpError(404, 'Record not found');
    Object.assign(record, data, { updatedAt: new Date().toISOString() });
    logActivity(
      this.manifest,
      resource,
      `Updated ${this.resourceSchema(resource).singular}`,
      record
    );
    return record;
  }

  patch(resource: string, id: string, data: Record<string, unknown>): void {
    const record = this.store(resource).get(id);
    if (record) {
      Object.assign(record, data, { updatedAt: new Date().toISOString() });
    }
  }

  async remove(resource: string, id: string): Promise<void> {
    const record = this.store(resource).get(id);
    if (!record) throw new HttpError(404, 'Record not found');
    this.store(resource).delete(id);
    logActivity(
      this.manifest,
      resource,
      `Deleted ${this.resourceSchema(resource).singular}`,
      record
    );
  }

  async invokeAction(
    resource: string,
    id: string,
    action: string,
    params: Record<string, unknown>
  ): Promise<ActionResult> {
    const record = this.store(resource).get(id);
    if (!record) throw new HttpError(404, 'Record not found');
    const handler = this.actionHandlers.get(`${resource}:${action}`);
    if (!handler) throw new HttpError(404, `Unknown action '${action}'`);
    const result = await handler(record, params, this);
    record.updatedAt = new Date().toISOString();
    logActivity(this.manifest, resource, result.message, record);
    return { ...result, record };
  }

  resourceSchema(resource: string): ResourceSchema {
    const schema = this.manifest.resources.find((r) => r.key === resource);
    if (!schema) throw new HttpError(404, `Unknown resource '${resource}'`);
    return schema;
  }
}

/** Validate required fields and apply schema defaults. */
export function buildRecordData(
  schema: ResourceSchema,
  data: Record<string, unknown>
): Record<string, unknown> {
  for (const field of schema.fields) {
    if (field.required && !field.readonly && isBlank(data[field.key])) {
      throw new HttpError(400, `'${field.label}' is required`);
    }
  }
  const defaults: Record<string, unknown> = {};
  for (const field of schema.fields) {
    if (field.defaultValue !== undefined && data[field.key] === undefined) {
      defaults[field.key] = field.defaultValue;
    }
  }
  return { ...defaults, ...data };
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function isBlank(value: unknown): boolean {
  return value === undefined || value === null || value === '';
}
