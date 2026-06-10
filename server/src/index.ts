import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { api } from './routes.js';
import { registerConnector } from './core/registry.js';
import { HttpError } from './core/mockConnector.js';
import { salesforce } from './connectors/salesforce.js';
import { vmware } from './connectors/vmware.js';
import { veeam } from './connectors/veeam.js';
import { xero } from './connectors/xero.js';
import { zendesk } from './connectors/zendesk.js';

registerConnector(salesforce);
registerConnector(vmware);
registerConnector(veeam);
registerConnector(xero);
registerConnector(zendesk);

const app = express();
app.use(express.json());
app.use('/api', api);

// Serve the built frontend in production (npm run build && npm start).
const webDist = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../web/dist'
);
app.use(express.static(webDist));
app.get(/^\/(?!api\/).*/, (_req, res, next) => {
  res.sendFile(path.join(webDist, 'index.html'), (err) => err && next());
});

app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    const status = err instanceof HttpError ? err.status : 500;
    const message = err instanceof Error ? err.message : 'Internal error';
    res.status(status).json({ error: message });
  }
);

const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => {
  console.log(`Glassware server listening on http://localhost:${port}`);
});
