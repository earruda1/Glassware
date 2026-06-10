import type { Connector } from './types.js';
import { HttpError } from './mockConnector.js';

const connectors = new Map<string, Connector>();

export function registerConnector(connector: Connector): void {
  connectors.set(connector.manifest.id, connector);
}

export function getConnector(id: string): Connector {
  const connector = connectors.get(id);
  if (!connector) throw new HttpError(404, `Unknown connector '${id}'`);
  return connector;
}

export function allConnectors(): Connector[] {
  return [...connectors.values()];
}
