import { db } from '../db.js';
import { buildRecordData, HttpError, type MockConnector } from './mockConnector.js';
import type {
  ActionResult,
  Connector,
  ConnectorManifest,
  ConnectorOps,
  RecordData,
} from './types.js';

export interface ConnectionRow {
  id: string;
  tenant_id: string;
  connector_id: string;
  name: string;
}

/**
 * Executes a connector definition against per-tenant database storage.
 * Same manifest, seeds, actions and hooks as the in-memory engine — but
 * every record belongs to one tenant's connection.
 */
export class DbConnector implements Connector, ConnectorOps {
  manifest: ConnectorManifest;

  constructor(
    private definition: MockConnector,
    private connection: ConnectionRow
  ) {
    this.manifest = definition.manifest;
  }

  /** Copy the definition's demo seed rows into this connection's storage. */
  seedDemoData(): void {
    for (const [resource, rows] of this.definition.seedRows) {
      for (const data of rows) {
        this.insert(resource, data);
      }
    }
  }

  private insert(resource: string, data: Record<string, unknown>): RecordData {
    const now = new Date().toISOString();
    const id = crypto.randomUUID().slice(0, 8);
    db.prepare(
      `INSERT INTO records (id, connection_id, resource, data, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(id, this.connection.id, resource, JSON.stringify(data), now, now);
    return { id, createdAt: now, updatedAt: now, ...data };
  }

  private row(resource: string, id: string): RecordData | undefined {
    const row = db
      .prepare(
        `SELECT id, data, created_at, updated_at FROM records
         WHERE connection_id = ? AND resource = ? AND id = ?`
      )
      .get(this.connection.id, resource, id) as
      | { id: string; data: string; created_at: string; updated_at: string }
      | undefined;
    if (!row) return undefined;
    return {
      id: row.id,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      ...JSON.parse(row.data),
    };
  }

  private save(resource: string, record: RecordData): void {
    const { id, createdAt: _c, updatedAt: _u, ...data } = record;
    db.prepare(
      `UPDATE records SET data = ?, updated_at = ?
       WHERE connection_id = ? AND resource = ? AND id = ?`
    ).run(
      JSON.stringify(data),
      new Date().toISOString(),
      this.connection.id,
      resource,
      id
    );
  }

  private log(resource: string, message: string, record: RecordData): void {
    db.prepare(
      `INSERT INTO activity (tenant_id, connection_id, connection_name,
         connector_color, connector_icon, resource, record_id, message, time)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      this.connection.tenant_id,
      this.connection.id,
      this.connection.name,
      this.manifest.color,
      this.manifest.icon,
      resource,
      record.id,
      message,
      new Date().toISOString()
    );
  }

  async list(resource: string): Promise<RecordData[]> {
    this.definition.resourceSchema(resource); // validates resource key
    const rows = db
      .prepare(
        `SELECT id, data, created_at, updated_at FROM records
         WHERE connection_id = ? AND resource = ?
         ORDER BY created_at DESC, id DESC`
      )
      .all(this.connection.id, resource) as Array<{
      id: string;
      data: string;
      created_at: string;
      updated_at: string;
    }>;
    return rows.map((row) => ({
      id: row.id,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      ...JSON.parse(row.data),
    }));
  }

  async get(resource: string, id: string): Promise<RecordData | undefined> {
    return this.row(resource, id);
  }

  async create(
    resource: string,
    data: Record<string, unknown>
  ): Promise<RecordData> {
    const schema = this.definition.resourceSchema(resource);
    const record = this.insert(resource, buildRecordData(schema, data));
    this.log(resource, `Created ${schema.singular}`, record);
    for (const hook of this.definition.createHooks.get(resource) ?? []) {
      hook(record, this);
    }
    return record;
  }

  async update(
    resource: string,
    id: string,
    data: Record<string, unknown>
  ): Promise<RecordData> {
    const record = this.row(resource, id);
    if (!record) throw new HttpError(404, 'Record not found');
    Object.assign(record, data);
    this.save(resource, record);
    this.log(
      resource,
      `Updated ${this.definition.resourceSchema(resource).singular}`,
      record
    );
    return this.row(resource, id)!;
  }

  patch(resource: string, id: string, data: Record<string, unknown>): void {
    const record = this.row(resource, id);
    if (!record) return; // connection or record gone; transition is moot
    Object.assign(record, data);
    this.save(resource, record);
  }

  async remove(resource: string, id: string): Promise<void> {
    const record = this.row(resource, id);
    if (!record) throw new HttpError(404, 'Record not found');
    db.prepare(
      `DELETE FROM records WHERE connection_id = ? AND resource = ? AND id = ?`
    ).run(this.connection.id, resource, id);
    this.log(
      resource,
      `Deleted ${this.definition.resourceSchema(resource).singular}`,
      record
    );
  }

  async invokeAction(
    resource: string,
    id: string,
    action: string,
    params: Record<string, unknown>
  ): Promise<ActionResult> {
    const record = this.row(resource, id);
    if (!record) throw new HttpError(404, 'Record not found');
    const handler = this.definition.actionHandlers.get(`${resource}:${action}`);
    if (!handler) throw new HttpError(404, `Unknown action '${action}'`);
    const result = await handler(record, params, this);
    this.save(resource, record);
    this.log(resource, result.message, record);
    return { ...result, record };
  }
}
