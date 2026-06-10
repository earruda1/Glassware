import { Router } from 'express';
import { allConnectors, getConnector } from './core/registry.js';
import { HttpError } from './core/mockConnector.js';
import { recentActivity } from './core/activity.js';

export const api = Router();

api.get('/connectors', (_req, res) => {
  res.json(allConnectors().map((c) => c.manifest));
});

api.get('/dashboard', async (_req, res, next) => {
  try {
    const connectors = await Promise.all(
      allConnectors().map(async (connector) => {
        const stats = await Promise.all(
          (connector.manifest.stats ?? []).map(async (stat) => {
            let records = await connector.list(stat.resource);
            if (stat.filter) {
              records = records.filter(
                (r) => r[stat.filter!.field] === stat.filter!.equals
              );
            }
            const value =
              stat.format === 'sum'
                ? records.reduce((sum, r) => sum + Number(r[stat.sumField!] ?? 0), 0)
                : records.length;
            return { label: stat.label, value, format: stat.format ?? 'count' };
          })
        );
        const { id, name, color, icon, category, description } = connector.manifest;
        return { id, name, color, icon, category, description, stats };
      })
    );
    res.json({ connectors, activity: recentActivity() });
  } catch (err) {
    next(err);
  }
});

api.get('/search', async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '').toLowerCase().trim();
    if (!q) return res.json([]);
    const results: unknown[] = [];
    for (const connector of allConnectors()) {
      for (const resource of connector.manifest.resources) {
        const records = await connector.list(resource.key);
        for (const record of records) {
          const haystack = resource.fields
            .map((f) => String(record[f.key] ?? ''))
            .join(' ')
            .toLowerCase();
          if (haystack.includes(q)) {
            results.push({
              connectorId: connector.manifest.id,
              connectorName: connector.manifest.name,
              connectorColor: connector.manifest.color,
              connectorIcon: connector.manifest.icon,
              resource: resource.key,
              resourceLabel: resource.label,
              record,
              // First non-empty field value as the display title.
              title:
                resource.fields
                  .map((f) => record[f.key])
                  .find((v) => typeof v === 'string' && v) ?? record.id,
            });
          }
          if (results.length >= 25) break;
        }
      }
    }
    res.json(results);
  } catch (err) {
    next(err);
  }
});

api.get('/connectors/:cid/resources/:rkey/records', async (req, res, next) => {
  try {
    const connector = getConnector(req.params.cid);
    res.json(await connector.list(req.params.rkey));
  } catch (err) {
    next(err);
  }
});

api.post('/connectors/:cid/resources/:rkey/records', async (req, res, next) => {
  try {
    const connector = getConnector(req.params.cid);
    res.status(201).json(await connector.create(req.params.rkey, req.body ?? {}));
  } catch (err) {
    next(err);
  }
});

api.get(
  '/connectors/:cid/resources/:rkey/records/:id',
  async (req, res, next) => {
    try {
      const connector = getConnector(req.params.cid);
      const record = await connector.get(req.params.rkey, req.params.id);
      if (!record) throw new HttpError(404, 'Record not found');
      res.json(record);
    } catch (err) {
      next(err);
    }
  }
);

api.patch(
  '/connectors/:cid/resources/:rkey/records/:id',
  async (req, res, next) => {
    try {
      const connector = getConnector(req.params.cid);
      res.json(
        await connector.update(req.params.rkey, req.params.id, req.body ?? {})
      );
    } catch (err) {
      next(err);
    }
  }
);

api.delete(
  '/connectors/:cid/resources/:rkey/records/:id',
  async (req, res, next) => {
    try {
      const connector = getConnector(req.params.cid);
      await connector.remove(req.params.rkey, req.params.id);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  }
);

api.post(
  '/connectors/:cid/resources/:rkey/records/:id/actions/:action',
  async (req, res, next) => {
    try {
      const connector = getConnector(req.params.cid);
      res.json(
        await connector.invokeAction(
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
