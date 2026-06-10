import type { ConnectorManifest, RecordData } from './types.js';

export interface ActivityEntry {
  id: number;
  time: string;
  connectorId: string;
  connectorName: string;
  connectorColor: string;
  connectorIcon: string;
  resource: string;
  recordId: string;
  message: string;
}

const MAX_ENTRIES = 200;
const entries: ActivityEntry[] = [];
let nextId = 1;

export function logActivity(
  manifest: ConnectorManifest,
  resource: string,
  message: string,
  record: RecordData
): void {
  entries.unshift({
    id: nextId++,
    time: new Date().toISOString(),
    connectorId: manifest.id,
    connectorName: manifest.name,
    connectorColor: manifest.color,
    connectorIcon: manifest.icon,
    resource,
    recordId: record.id,
    message,
  });
  if (entries.length > MAX_ENTRIES) entries.length = MAX_ENTRIES;
}

export function recentActivity(limit = 30): ActivityEntry[] {
  return entries.slice(0, limit);
}
