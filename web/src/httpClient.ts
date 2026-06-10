import type {
  ActionResult,
  ConnectorManifest,
  DashboardData,
  RecordData,
  SearchResult,
} from './types';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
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
  connectors: () => request<ConnectorManifest[]>('/connectors'),
  dashboard: () => request<DashboardData>('/dashboard'),
  search: (q: string) =>
    request<SearchResult[]>(`/search?q=${encodeURIComponent(q)}`),
  listRecords: (cid: string, rkey: string) =>
    request<RecordData[]>(`/connectors/${cid}/resources/${rkey}/records`),
  createRecord: (cid: string, rkey: string, data: Record<string, unknown>) =>
    request<RecordData>(`/connectors/${cid}/resources/${rkey}/records`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateRecord: (
    cid: string,
    rkey: string,
    id: string,
    data: Record<string, unknown>
  ) =>
    request<RecordData>(`/connectors/${cid}/resources/${rkey}/records/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteRecord: (cid: string, rkey: string, id: string) =>
    request<void>(`/connectors/${cid}/resources/${rkey}/records/${id}`, {
      method: 'DELETE',
    }),
  invokeAction: (
    cid: string,
    rkey: string,
    id: string,
    action: string,
    params: Record<string, unknown>
  ) =>
    request<ActionResult>(
      `/connectors/${cid}/resources/${rkey}/records/${id}/actions/${action}`,
      { method: 'POST', body: JSON.stringify(params) }
    ),
};
