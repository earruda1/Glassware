import { Router, type Request } from 'express';
import { db } from './db.js';
import { requireAuth, requireRole } from './auth.js';
import { catalog, getDefinition } from './connectors/index.js';
import { DbConnector, type ConnectionRow } from './core/dbConnector.js';
import { HttpError } from './core/mockConnector.js';
import { dashboardData, searchAll } from './core/queries.js';

export const api = Router();
api.use(requireAuth);

// ---------- Catalog & connections (the self-service part) ----------

api.get('/catalog', (_req, res) => {
  res.json(catalog.map((c) => c.manifest));
});

function tenantConnections(tenantId: string): ConnectionRow[] {
  return db
    .prepare(
      `SELECT id, tenant_id, connector_id, name FROM connections
       WHERE tenant_id = ? ORDER BY created_at`
    )
    .all(tenantId) as ConnectionRow[];
}

function connectionForRequest(req: Request): DbConnector {
  const row = db
    .prepare(
      `SELECT id, tenant_id, connector_id, name FROM connections
       WHERE id = ? AND tenant_id = ?`
    )
    .get(req.params.connId, req.auth!.tenantId) as ConnectionRow | undefined;
  if (!row) throw new HttpError(404, 'Unknown connection');
  const definition = getDefinition(row.connector_id);
  if (!definition) throw new HttpError(500, `Connector '${row.connector_id}' missing from catalog`);
  return new DbConnector(definition, row);
}

function serializeConnection(row: ConnectionRow) {
  return {
    id: row.id,
    name: row.name,
    connectorId: row.connector_id,
    manifest: getDefinition(row.connector_id)?.manifest,
  };
}

api.get('/connections', (req, res) => {
  res.json(tenantConnections(req.auth!.tenantId).map(serializeConnection));
});

api.post('/connections', requireRole('admin'), (req, res, next) => {
  try {
    const { connectorId, name } = req.body ?? {};
    const definition = getDefinition(String(connectorId ?? ''));
    if (!definition) throw new HttpError(400, 'Unknown connector');
    const row: ConnectionRow = {
      id: crypto.randomUUID().slice(0, 12),
      tenant_id: req.auth!.tenantId,
      connector_id: definition.manifest.id,
      name: String(name ?? '').trim() || definition.manifest.name,
    };
    db.prepare(
      `INSERT INTO connections (id, tenant_id, connector_id, name, created_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(row.id, row.tenant_id, row.connector_id, row.name, new Date().toISOString());
    // Phase 1: every connection is a demo instance seeded with sample data.
    // Phase 2 replaces this with real credential/OAuth setup per connector.
    new DbConnector(definition, row).seedDemoData();
    res.status(201).json(serializeConnection(row));
  } catch (err) {
    next(err);
  }
});

api.delete('/connections/:connId', requireRole('admin'), (req, res, next) => {
  try {
    const result = db
      .prepare(`DELETE FROM connections WHERE id = ? AND tenant_id = ?`)
      .run(req.params.connId, req.auth!.tenantId);
    if (result.changes === 0) throw new HttpError(404, 'Unknown connection');
    db.prepare(`DELETE FROM records WHERE connection_id = ?`).run(req.params.connId);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// ---------- Team ----------

api.get('/members', (req, res) => {
  const members = db
    .prepare(
      `SELECT u.id, u.name, u.email, m.role FROM memberships m
       JOIN users u ON u.id = m.user_id WHERE m.tenant_id = ?
       ORDER BY u.created_at`
    )
    .all(req.auth!.tenantId);
  res.json(members);
});

api.post('/invites', requireRole('admin'), (req, res, next) => {
  try {
    const role = ['admin', 'operator', 'viewer'].includes(req.body?.role)
      ? req.body.role
      : 'operator';
    const code = crypto.randomUUID().slice(0, 8);
    db.prepare(
      `INSERT INTO invites (code, tenant_id, role, created_at) VALUES (?, ?, ?, ?)`
    ).run(code, req.auth!.tenantId, role, new Date().toISOString());
    res.status(201).json({ code, role });
  } catch (err) {
    next(err);
  }
});

// ---------- Cross-connection views ----------

api.get('/dashboard', async (req, res, next) => {
  try {
    const rows = tenantConnections(req.auth!.tenantId);
    const connectors = rows.map(
      (row) => new DbConnector(getDefinition(row.connector_id)!, row)
    );
    const data = await dashboardData(connectors);
    const summaries = data.connectors.map((summary, i) => ({
      ...summary,
      connectionId: rows[i].id,
      name: rows[i].name,
      connectorId: rows[i].connector_id,
    }));
    const activity = db
      .prepare(
        `SELECT id, time, connection_id AS connectionId,
                connection_name AS connectorName, connector_color AS connectorColor,
                connector_icon AS connectorIcon, resource, record_id AS recordId, message
         FROM activity WHERE tenant_id = ? ORDER BY id DESC LIMIT 30`
      )
      .all(req.auth!.tenantId);
    res.json({ connectors: summaries, activity });
  } catch (err) {
    next(err);
  }
});

api.get('/search', async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '');
    const results: unknown[] = [];
    for (const row of tenantConnections(req.auth!.tenantId)) {
      const connector = new DbConnector(getDefinition(row.connector_id)!, row);
      for (const hit of await searchAll([connector], q, 25 - results.length)) {
        results.push({ ...hit, connectionId: row.id, connectorName: row.name });
      }
      if (results.length >= 25) break;
    }
    res.json(results);
  } catch (err) {
    next(err);
  }
});

// ---------- Generic records & actions (viewer = read-only) ----------

api.get('/connections/:connId/resources/:rkey/records', async (req, res, next) => {
  try {
    res.json(await connectionForRequest(req).list(req.params.rkey));
  } catch (err) {
    next(err);
  }
});

api.post(
  '/connections/:connId/resources/:rkey/records',
  requireRole('operator'),
  async (req, res, next) => {
    try {
      res
        .status(201)
        .json(await connectionForRequest(req).create(req.params.rkey, req.body ?? {}));
    } catch (err) {
      next(err);
    }
  }
);

api.get(
  '/connections/:connId/resources/:rkey/records/:id',
  async (req, res, next) => {
    try {
      const record = await connectionForRequest(req).get(req.params.rkey, req.params.id);
      if (!record) throw new HttpError(404, 'Record not found');
      res.json(record);
    } catch (err) {
      next(err);
    }
  }
);

api.patch(
  '/connections/:connId/resources/:rkey/records/:id',
  requireRole('operator'),
  async (req, res, next) => {
    try {
      res.json(
        await connectionForRequest(req).update(req.params.rkey, req.params.id, req.body ?? {})
      );
    } catch (err) {
      next(err);
    }
  }
);

api.delete(
  '/connections/:connId/resources/:rkey/records/:id',
  requireRole('operator'),
  async (req, res, next) => {
    try {
      await connectionForRequest(req).remove(req.params.rkey, req.params.id);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  }
);

api.post(
  '/connections/:connId/resources/:rkey/records/:id/actions/:action',
  requireRole('operator'),
  async (req, res, next) => {
    try {
      res.json(
        await connectionForRequest(req).invokeAction(
          req.params.rkey,
          req.params.id,
          req.params.action,
          req.body ?? {}
        )
      );
    } catch (err) {
      next(err);
    }
  }
);
