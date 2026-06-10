import type { Connector } from './types.js';
import { recentActivity, type ActivityEntry } from './activity.js';

/**
 * Cross-connector queries shared by the HTTP API and the standalone
 * in-browser build.
 */

export interface DashboardStatValue {
  label: string;
  value: number;
  format: 'count' | 'sum';
}

export interface DashboardConnectorSummary {
  id: string;
  name: string;
  color: string;
  icon: string;
  category: string;
  description: string;
  stats: DashboardStatValue[];
}

export interface DashboardPayload {
  connectors: DashboardConnectorSummary[];
  activity: ActivityEntry[];
}

export async function dashboardData(
  connectors: Connector[]
): Promise<DashboardPayload> {
  const summaries = await Promise.all(
    connectors.map(async (connector) => {
      const stats = await Promise.all(
        (connector.manifest.stats ?? []).map(
          async (stat): Promise<DashboardStatValue> => {
            let records = await connector.list(stat.resource);
            if (stat.filter) {
              records = records.filter(
                (r) => r[stat.filter!.field] === stat.filter!.equals
              );
            }
            const value =
              stat.format === 'sum'
                ? records.reduce(
                    (sum, r) => sum + Number(r[stat.sumField!] ?? 0),
                    0
                  )
                : records.length;
            return { label: stat.label, value, format: stat.format ?? 'count' };
          }
        )
      );
      const { id, name, color, icon, category, description } =
        connector.manifest;
      return { id, name, color, icon, category, description, stats };
    })
  );
  return { connectors: summaries, activity: recentActivity() };
}

export interface SearchHit {
  connectorId: string;
  connectorName: string;
  connectorColor: string;
  connectorIcon: string;
  resource: string;
  resourceLabel: string;
  record: Record<string, unknown> & { id: string };
  title: unknown;
}

export async function searchAll(
  connectors: Connector[],
  query: string,
  limit = 25
): Promise<SearchHit[]> {
  const q = query.toLowerCase().trim();
  if (!q) return [];
  const results: SearchHit[] = [];
  for (const connector of connectors) {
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
            // First non-empty string field value as the display title.
            title:
              resource.fields
                .map((f) => record[f.key])
                .find((v) => typeof v === 'string' && v) ?? record.id,
          });
        }
        if (results.length >= limit) return results;
      }
    }
  }
  return results;
}
