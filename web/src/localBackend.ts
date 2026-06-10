/**
 * In-browser backend for the standalone single-file build. Imports the same
 * connector definitions and query logic the Node server uses — the mock
 * engine has no server dependencies, so the whole "backend" runs in the
 * browser tab. Only included in `vite build --mode standalone`.
 */
import { salesforce } from '../../server/src/connectors/salesforce.js';
import { vmware } from '../../server/src/connectors/vmware.js';
import { veeam } from '../../server/src/connectors/veeam.js';
import { xero } from '../../server/src/connectors/xero.js';
import { zendesk } from '../../server/src/connectors/zendesk.js';
import { dashboardData, searchAll } from '../../server/src/core/queries.js';
import type { Connector } from '../../server/src/core/types.js';
import type {
  ActionResult,
  ConnectorManifest,
  DashboardData,
  RecordData,
  SearchResult,
} from './types';

const connectors: Connector[] = [salesforce, vmware, veeam, xero, zendesk];

function get(id: string): Connector {
  const connector = connectors.find((c) => c.manifest.id === id);
  if (!connector) throw new Error(`Unknown connector '${id}'`);
  return connector;
}

export const apiClient = {
  connectors: async () => connectors.map((c) => c.manifest) as ConnectorManifest[],
  dashboard: async () => (await dashboardData(connectors)) as DashboardData,
  search: async (q: string) =>
    (await searchAll(connectors, q)) as SearchResult[],
  listRecords: async (cid: string, rkey: string) =>
    (await get(cid).list(rkey)) as RecordData[],
  createRecord: async (cid: string, rkey: string, data: Record<string, unknown>) =>
    (await get(cid).create(rkey, data)) as RecordData,
  updateRecord: async (
    cid: string,
    rkey: string,
    id: string,
    data: Record<string, unknown>
  ) => (await get(cid).update(rkey, id, data)) as RecordData,
  deleteRecord: async (cid: string, rkey: string, id: string) =>
    get(cid).remove(rkey, id),
  invokeAction: async (
    cid: string,
    rkey: string,
    id: string,
    action: string,
    params: Record<string, unknown>
  ) => (await get(cid).invokeAction(rkey, id, action, params)) as ActionResult,
};
