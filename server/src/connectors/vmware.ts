import { MockConnector } from '../core/mockConnector.js';

const VM_STATUS_COLORS = {
  Provisioning: '#f59e0b',
  Running: '#22c55e',
  Stopped: '#64748b',
  Suspended: '#a855f7',
  Restarting: '#0ea5e9',
};

export const vmware = new MockConnector({
  id: 'vmware',
  name: 'VMware vSphere',
  vendor: 'Broadcom',
  category: 'Virtualization',
  color: '#78be20',
  icon: '🖥️',
  description: 'Virtual infrastructure — VMs, hosts and datastores.',
  resources: [
    {
      key: 'vms',
      label: 'Virtual Machines',
      singular: 'Virtual Machine',
      icon: '💻',
      fields: [
        { key: 'name', label: 'VM Name', type: 'string', required: true, inTable: true },
        {
          key: 'os',
          label: 'Guest OS',
          type: 'select',
          options: ['Ubuntu 24.04', 'Windows Server 2025', 'RHEL 9', 'Debian 12'],
          required: true,
          inTable: true,
        },
        { key: 'cpus', label: 'vCPUs', type: 'number', required: true, defaultValue: 2, inTable: true },
        { key: 'memoryGb', label: 'Memory (GB)', type: 'number', required: true, defaultValue: 4, inTable: true },
        { key: 'diskGb', label: 'Disk (GB)', type: 'number', required: true, defaultValue: 60 },
        {
          key: 'host',
          label: 'Host',
          type: 'select',
          options: ['esxi-prod-01', 'esxi-prod-02', 'esxi-dr-01'],
          defaultValue: 'esxi-prod-01',
          inTable: true,
        },
        {
          key: 'status',
          label: 'Power State',
          type: 'select',
          options: Object.keys(VM_STATUS_COLORS),
          readonly: true,
          defaultValue: 'Provisioning',
          inTable: true,
          badgeColors: VM_STATUS_COLORS,
        },
        { key: 'snapshots', label: 'Snapshots', type: 'number', readonly: true, defaultValue: 0 },
        { key: 'ip', label: 'IP Address', type: 'string', readonly: true },
      ],
      actions: [
        {
          key: 'power-on',
          label: 'Power On',
          variant: 'success',
          visibleWhen: { field: 'status', in: ['Stopped', 'Suspended'] },
        },
        {
          key: 'power-off',
          label: 'Power Off',
          variant: 'danger',
          visibleWhen: { field: 'status', in: ['Running'] },
        },
        {
          key: 'restart',
          label: 'Restart',
          visibleWhen: { field: 'status', in: ['Running'] },
        },
        {
          key: 'snapshot',
          label: 'Take Snapshot',
          params: [
            { key: 'snapshotName', label: 'Snapshot Name', type: 'string', required: true, placeholder: 'pre-upgrade' },
          ],
        },
      ],
    },
    {
      key: 'hosts',
      label: 'Hosts',
      singular: 'Host',
      icon: '🗄️',
      creatable: false,
      editable: false,
      deletable: false,
      fields: [
        { key: 'name', label: 'Host Name', type: 'string', inTable: true },
        { key: 'cluster', label: 'Cluster', type: 'string', inTable: true },
        { key: 'cpuUsage', label: 'CPU %', type: 'number', inTable: true },
        { key: 'memUsage', label: 'Memory %', type: 'number', inTable: true },
        {
          key: 'status',
          label: 'Status',
          type: 'select',
          options: ['Connected', 'Maintenance'],
          inTable: true,
          badgeColors: { Connected: '#22c55e', Maintenance: '#f59e0b' },
        },
      ],
      actions: [
        {
          key: 'enter-maintenance',
          label: 'Enter Maintenance Mode',
          variant: 'danger',
          visibleWhen: { field: 'status', in: ['Connected'] },
        },
        {
          key: 'exit-maintenance',
          label: 'Exit Maintenance Mode',
          variant: 'success',
          visibleWhen: { field: 'status', in: ['Maintenance'] },
        },
      ],
    },
    {
      key: 'datastores',
      label: 'Datastores',
      singular: 'Datastore',
      icon: '💾',
      creatable: false,
      editable: false,
      deletable: false,
      fields: [
        { key: 'name', label: 'Name', type: 'string', inTable: true },
        { key: 'type', label: 'Type', type: 'string', inTable: true },
        { key: 'capacityGb', label: 'Capacity (GB)', type: 'number', inTable: true },
        { key: 'freeGb', label: 'Free (GB)', type: 'number', inTable: true },
      ],
    },
  ],
  stats: [
    { label: 'Running VMs', resource: 'vms', filter: { field: 'status', equals: 'Running' } },
    { label: 'Total VMs', resource: 'vms' },
    { label: 'Hosts', resource: 'hosts' },
  ],
});

vmware
  .seed('vms', [
    { name: 'web-prod-01', os: 'Ubuntu 24.04', cpus: 4, memoryGb: 8, diskGb: 80, host: 'esxi-prod-01', status: 'Running', snapshots: 2, ip: '10.0.1.21' },
    { name: 'db-prod-01', os: 'RHEL 9', cpus: 8, memoryGb: 32, diskGb: 500, host: 'esxi-prod-02', status: 'Running', snapshots: 5, ip: '10.0.1.30' },
    { name: 'build-runner-03', os: 'Debian 12', cpus: 4, memoryGb: 16, diskGb: 120, host: 'esxi-prod-01', status: 'Stopped', snapshots: 0, ip: '' },
  ])
  .seed('hosts', [
    { name: 'esxi-prod-01', cluster: 'prod-cluster', cpuUsage: 62, memUsage: 71, status: 'Connected' },
    { name: 'esxi-prod-02', cluster: 'prod-cluster', cpuUsage: 48, memUsage: 55, status: 'Connected' },
    { name: 'esxi-dr-01', cluster: 'dr-cluster', cpuUsage: 12, memUsage: 18, status: 'Connected' },
  ])
  .seed('datastores', [
    { name: 'vsan-prod', type: 'vSAN', capacityGb: 8192, freeGb: 3100 },
    { name: 'nfs-archive', type: 'NFS', capacityGb: 16384, freeGb: 9800 },
  ]);

/** New VMs provision asynchronously, then come up Running with an IP. */
const originalCreate = vmware.create.bind(vmware);
vmware.create = async (resource, data) => {
  const record = await originalCreate(resource, data);
  if (resource === 'vms') {
    setTimeout(() => {
      vmware.patch('vms', record.id, {
        status: 'Running',
        ip: `10.0.1.${100 + Math.floor(Math.random() * 100)}`,
      });
    }, 6000);
  }
  return record;
};

vmware.onAction('vms', 'power-on', (record) => {
  record.status = 'Running';
  return { message: `Powered on ${record.name}` };
});

vmware.onAction('vms', 'power-off', (record) => {
  record.status = 'Stopped';
  return { message: `Powered off ${record.name}` };
});

vmware.onAction('vms', 'restart', (record, _params, connector) => {
  record.status = 'Restarting';
  setTimeout(() => connector.patch('vms', record.id, { status: 'Running' }), 5000);
  return { message: `Restarting ${record.name}…` };
});

vmware.onAction('vms', 'snapshot', (record, params) => {
  record.snapshots = Number(record.snapshots ?? 0) + 1;
  return {
    message: `Snapshot "${params.snapshotName}" created for ${record.name}`,
  };
});

vmware.onAction('hosts', 'enter-maintenance', (record) => {
  record.status = 'Maintenance';
  return { message: `${record.name} entering maintenance mode` };
});

vmware.onAction('hosts', 'exit-maintenance', (record) => {
  record.status = 'Connected';
  return { message: `${record.name} exited maintenance mode` };
});
