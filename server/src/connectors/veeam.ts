import { MockConnector } from '../core/mockConnector.js';

const JOB_STATUS_COLORS = {
  Idle: '#64748b',
  Running: '#0ea5e9',
  Success: '#22c55e',
  Warning: '#f59e0b',
  Failed: '#ef4444',
  Disabled: '#475569',
};

export const veeam = new MockConnector({
  id: 'veeam',
  name: 'Veeam Backup',
  vendor: 'Veeam Software',
  category: 'Data Protection',
  color: '#00b336',
  icon: '🛡️',
  description: 'Backup & replication — jobs, repositories and restore points.',
  resources: [
    {
      key: 'jobs',
      label: 'Backup Jobs',
      singular: 'Backup Job',
      icon: '📦',
      fields: [
        { key: 'name', label: 'Job Name', type: 'string', required: true, inTable: true },
        {
          key: 'type',
          label: 'Job Type',
          type: 'select',
          options: ['VM Backup', 'File Backup', 'Replication', 'Backup Copy'],
          required: true,
          inTable: true,
        },
        { key: 'source', label: 'Source', type: 'string', required: true, placeholder: 'e.g. prod-cluster/web-*', inTable: true },
        {
          key: 'repository',
          label: 'Target Repository',
          type: 'select',
          options: ['repo-local-01', 'repo-offsite-01', 's3-archive'],
          required: true,
        },
        {
          key: 'schedule',
          label: 'Schedule',
          type: 'select',
          options: ['Daily 22:00', 'Every 4 hours', 'Weekly Sun 02:00', 'Manual'],
          defaultValue: 'Daily 22:00',
          inTable: true,
        },
        { key: 'retentionDays', label: 'Retention (days)', type: 'number', defaultValue: 14 },
        {
          key: 'status',
          label: 'Last Result',
          type: 'select',
          options: Object.keys(JOB_STATUS_COLORS),
          readonly: true,
          defaultValue: 'Idle',
          inTable: true,
          badgeColors: JOB_STATUS_COLORS,
        },
        { key: 'lastRun', label: 'Last Run', type: 'date', readonly: true, inTable: true },
      ],
      actions: [
        {
          key: 'run-now',
          label: 'Run Now',
          variant: 'success',
          visibleWhen: { field: 'status', in: ['Idle', 'Success', 'Warning', 'Failed'] },
        },
        {
          key: 'disable',
          label: 'Disable Job',
          variant: 'danger',
          visibleWhen: { field: 'status', in: ['Idle', 'Success', 'Warning', 'Failed'] },
        },
        {
          key: 'enable',
          label: 'Enable Job',
          variant: 'success',
          visibleWhen: { field: 'status', in: ['Disabled'] },
        },
      ],
    },
    {
      key: 'repositories',
      label: 'Repositories',
      singular: 'Repository',
      icon: '🗃️',
      creatable: false,
      editable: false,
      deletable: false,
      fields: [
        { key: 'name', label: 'Name', type: 'string', inTable: true },
        { key: 'type', label: 'Type', type: 'string', inTable: true },
        { key: 'capacityTb', label: 'Capacity (TB)', type: 'number', inTable: true },
        { key: 'usedTb', label: 'Used (TB)', type: 'number', inTable: true },
      ],
    },
    {
      key: 'restorePoints',
      label: 'Restore Points',
      singular: 'Restore Point',
      icon: '⏪',
      creatable: false,
      editable: false,
      fields: [
        { key: 'vm', label: 'Workload', type: 'string', inTable: true },
        { key: 'job', label: 'Job', type: 'string', inTable: true },
        { key: 'created', label: 'Created', type: 'date', inTable: true },
        { key: 'sizeGb', label: 'Size (GB)', type: 'number', inTable: true },
        {
          key: 'kind',
          label: 'Type',
          type: 'select',
          options: ['Full', 'Incremental'],
          inTable: true,
          badgeColors: { Full: '#0ea5e9', Incremental: '#64748b' },
        },
      ],
      actions: [
        {
          key: 'restore',
          label: 'Restore',
          variant: 'danger',
          description: 'Restore this workload from the selected restore point.',
          params: [
            {
              key: 'mode',
              label: 'Restore Mode',
              type: 'select',
              options: ['Original location', 'New location'],
              required: true,
            },
          ],
        },
      ],
    },
  ],
  stats: [
    { label: 'Backup Jobs', resource: 'jobs' },
    { label: 'Failed Jobs', resource: 'jobs', filter: { field: 'status', equals: 'Failed' } },
    { label: 'Restore Points', resource: 'restorePoints' },
  ],
});

veeam
  .seed('jobs', [
    { name: 'Prod VMs Nightly', type: 'VM Backup', source: 'prod-cluster/*', repository: 'repo-local-01', schedule: 'Daily 22:00', retentionDays: 14, status: 'Success', lastRun: '2026-06-09' },
    { name: 'DB Replication', type: 'Replication', source: 'db-prod-01', repository: 'repo-offsite-01', schedule: 'Every 4 hours', retentionDays: 7, status: 'Warning', lastRun: '2026-06-10' },
    { name: 'Archive to S3', type: 'Backup Copy', source: 'repo-local-01', repository: 's3-archive', schedule: 'Weekly Sun 02:00', retentionDays: 90, status: 'Failed', lastRun: '2026-06-08' },
  ])
  .seed('repositories', [
    { name: 'repo-local-01', type: 'ReFS Local', capacityTb: 48, usedTb: 31 },
    { name: 'repo-offsite-01', type: 'Hardened Linux', capacityTb: 96, usedTb: 44 },
    { name: 's3-archive', type: 'Object Storage', capacityTb: 500, usedTb: 122 },
  ])
  .seed('restorePoints', [
    { vm: 'web-prod-01', job: 'Prod VMs Nightly', created: '2026-06-09', sizeGb: 42, kind: 'Incremental' },
    { vm: 'db-prod-01', job: 'Prod VMs Nightly', created: '2026-06-09', sizeGb: 310, kind: 'Full' },
    { vm: 'db-prod-01', job: 'DB Replication', created: '2026-06-10', sizeGb: 28, kind: 'Incremental' },
  ]);

veeam.onAction('jobs', 'run-now', (record, _params, connector) => {
  record.status = 'Running';
  setTimeout(() => {
    connector.patch('jobs', record.id, {
      status: 'Success',
      lastRun: new Date().toISOString().slice(0, 10),
    });
  }, 8000);
  return { message: `Backup job "${record.name}" started` };
});

veeam.onAction('jobs', 'disable', (record) => {
  record.status = 'Disabled';
  return { message: `Backup job "${record.name}" disabled` };
});

veeam.onAction('jobs', 'enable', (record) => {
  record.status = 'Idle';
  return { message: `Backup job "${record.name}" enabled` };
});

veeam.onAction('restorePoints', 'restore', (record, params) => {
  return {
    message: `Restore of ${record.vm} started (${params.mode})`,
  };
});
