import { Router } from 'express';
import { allConnectors, getConnector } from './core/registry.js';
import { HttpError } from './core/mockConnector.js';
import { dashboardData, searchAll } from './core/queries.js';

export const api = Router();

api.get('/connectors', (_req, res) => {
  res.json(allConnectors().map((c) => c.manifest));
});

api.get('/dashboard', async (_req, res, next) => {
  try {
    res.json(await dashboardData(allConnectors()));
  } catch (err) {
    next(err);
  }
});

api.get('/search', async (req, res, next) => {
  try {
    res.json(await searchAll(allConnectors(), String(req.query.q ?? '')));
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
