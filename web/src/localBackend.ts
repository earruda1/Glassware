/**
 * In-browser backend for the standalone single-file build. Presents the same
 * client surface as httpClient.ts but runs the mock engine in the tab as a
 * fixed demo workspace (one tenant, admin role, all five apps connected).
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
  Connection,
  ConnectorManifest,
  DashboardData,
  Member,
  RecordData,
  Role,
  SearchResult,
  Session,
} from './types';

const engines: Connector[] = [salesforce, vmware, veeam, xero, zendesk];

const demoSession: Session = {
  user: { id: 'demo-user', email: 'demo@glassware.app', name: 'Demo Admin' },
  tenant: { id: 'demo-tenant', name: 'Glassware Demo' },
  role: 'admin',
};

function get(connectionId: string): Connector {
  const engine = engines.find((c) => c.manifest.id === connectionId);
  if (!engine) throw new Error(`Unknown connection '${connectionId}'`);
  return engine;
}

export const apiClient = {
  me: async () => demoSession,
  signup: async () => demoSession,
  login: async () => demoSession,
  logout: async () => undefined,

  catalog: async () => engines.map((c) => c.manifest) as ConnectorManifest[],
  connections: async (): Promise<Connection[]> =>
    engines.map((c) => ({
      id: c.manifest.id,
      name: c.manifest.name,
      connectorId: c.manifest.id,
      manifest: c.manifest as ConnectorManifest,
    })),
  createConnection: async (): Promise<Connection> => {
    throw new Error('Connections are fixed in the standalone demo');
  },
  deleteConnection: async (): Promise<void> => {
    throw new Error('Connections are fixed in the standalone demo');
  },

  members: async (): Promise<Member[]> => [
    { id: 'demo-user', name: 'Demo Admin', email: 'demo@glassware.app', role: 'admin' },
  ],
  createInvite: async (role: Role) => ({ code: 'demo-only', role }),

  dashboard: async (): Promise<DashboardData> => {
    const data = await dashboardData(engines);
    return {
      ...data,
      connectors: data.connectors.map((summary) => ({
        ...summary,
        connectionId: summary.id,
        connectorId: summary.id,
      })),
      activity: data.activity.map((entry) => ({
        ...entry,
        connectionId: entry.connectorId,
      })),
    } as DashboardData;
  },
  search: async (q: string) =>
    (await searchAll(engines, q)).map((hit) => ({
      ...hit,
      connectionId: hit.connectorId,
    })) as unknown as SearchResult[],

  listRecords: async (connId: string, rkey: string) =>
    (await get(connId).list(rkey)) as RecordData[],
  createRecord: async (connId: string, rkey: string, data: Record<string, unknown>) =>
    (await get(connId).create(rkey, data)) as RecordData,
  updateRecord: async (
    connId: string,
    rkey: string,
    id: string,
    data: Record<string, unknown>
  ) => (await get(connId).update(rkey, id, data)) as RecordData,
  deleteRecord: async (connId: string, rkey: string, id: string) =>
    get(connId).remove(rkey, id),
  invokeAction: async (
    connId: string,
    rkey: string,
    id: string,
    action: string,
    params: Record<string, unknown>
  ) => (await get(connId).invokeAction(rkey, id, action, params)) as ActionResult,
};
