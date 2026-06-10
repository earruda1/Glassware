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

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error ?? res.statusText);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const apiClient = {
  // ----- auth -----
  me: async (): Promise<Session | null> => {
    try {
      return await request<Session>('/auth/me');
    } catch {
      return null;
    }
  },
  signup: (data: {
    name: string;
    email: string;
    password: string;
    orgName?: string;
    inviteCode?: string;
  }) =>
    request<Session>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  login: (email: string, password: string) =>
    request<Session>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  logout: () => request<void>('/auth/logout', { method: 'POST' }),

  // ----- catalog & connections -----
  catalog: () => request<ConnectorManifest[]>('/catalog'),
  connections: () => request<Connection[]>('/connections'),
  createConnection: (connectorId: string, name?: string) =>
    request<Connection>('/connections', {
      method: 'POST',
      body: JSON.stringify({ connectorId, name }),
    }),
  deleteConnection: (id: string) =>
    request<void>(`/connections/${id}`, { method: 'DELETE' }),

  // ----- team -----
  members: () => request<Member[]>('/members'),
  createInvite: (role: Role) =>
    request<{ code: string; role: Role }>('/invites', {
      method: 'POST',
      body: JSON.stringify({ role }),
    }),

  // ----- cross-connection views -----
  dashboard: () => request<DashboardData>('/dashboard'),
  search: (q: string) =>
    request<SearchResult[]>(`/search?q=${encodeURIComponent(q)}`),

  // ----- generic records & actions -----
  listRecords: (connId: string, rkey: string) =>
    request<RecordData[]>(`/connections/${connId}/resources/${rkey}/records`),
  createRecord: (connId: string, rkey: string, data: Record<string, unknown>) =>
    request<RecordData>(`/connections/${connId}/resources/${rkey}/records`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateRecord: (
    connId: string,
    rkey: string,
    id: string,
    data: Record<string, unknown>
  ) =>
    request<RecordData>(
      `/connections/${connId}/resources/${rkey}/records/${id}`,
      { method: 'PATCH', body: JSON.stringify(data) }
    ),
  deleteRecord: (connId: string, rkey: string, id: string) =>
    request<void>(`/connections/${connId}/resources/${rkey}/records/${id}`, {
      method: 'DELETE',
    }),
  invokeAction: (
    connId: string,
    rkey: string,
    id: string,
    action: string,
    params: Record<string, unknown>
  ) =>
    request<ActionResult>(
      `/connections/${connId}/resources/${rkey}/records/${id}/actions/${action}`,
      { method: 'POST', body: JSON.stringify(params) }
    ),
};
