import { randomUUID } from 'node:crypto';
import type {
  ActionResult,
  Connector,
  ConnectorManifest,
  RecordData,
} from './types.js';
import { logActivity } from './activity.js';

export type ActionHandler = (
  record: RecordData,
  params: Record<string, unknown>,
  connector: MockConnector
) => ActionResult | Promise<ActionResult>;

/**
 * In-memory data provider implementing the Connector contract. Real
 * integrations replace this class with an API client; the manifest, routes,
 * and UI are unchanged.
 */
export class MockConnector implements Connector {
  private stores = new Map<string, Map<string, RecordData>>();
  private actionHandlers = new Map<string, ActionHandler>();

  constructor(public manifest: ConnectorManifest) {
    for (const resource of manifest.resources) {
      this.stores.set(resource.key, new Map());
    }
  }

  seed(resource: string, records: Array<Record<string, unknown>>): this {
    for (const data of records) {
      const now = new Date().toISOString();
      const record: RecordData = {
        id: randomUUID().slice(0, 8),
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
    for (const field of schema.fields) {
      if (field.required && !field.readonly && isBlank(data[field.key])) {
        throw new HttpError(400, `'${field.label}' is required`);
      }
    }
    const now = new Date().toISOString();
    const defaults: Record<string, unknown> = {};
    for (const field of schema.fields) {
      if (field.defaultValue !== undefined && data[field.key] === undefined) {
        defaults[field.key] = field.defaultValue;
      }
    }
    const record: RecordData = {
      id: randomUUID().slice(0, 8),
      createdAt: now,
      updatedAt: now,
      ...defaults,
      ...data,
    };
    this.store(resource).set(record.id, record);
    logActivity(this.manifest, resource, `Created ${schema.singular}`, record);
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

  /** Mutate state without an activity-log entry (for simulated transitions). */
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

  resourceSchema(resource: string) {
    const schema = this.manifest.resources.find((r) => r.key === resource);
    if (!schema) throw new HttpError(404, `Unknown resource '${resource}'`);
    return schema;
  }
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function isBlank(value: unknown): boolean {
  return value === undefined || value === null || value === '';
}
