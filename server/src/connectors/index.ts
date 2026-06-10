import type { MockConnector } from '../core/mockConnector.js';
import { salesforce } from './salesforce.js';
import { vmware } from './vmware.js';
import { veeam } from './veeam.js';
import { xero } from './xero.js';
import { zendesk } from './zendesk.js';

/** The connector catalog. Add new integrations here — nothing else changes. */
export const catalog: MockConnector[] = [salesforce, vmware, veeam, xero, zendesk];

export function getDefinition(connectorId: string): MockConnector | undefined {
  return catalog.find((c) => c.manifest.id === connectorId);
}
