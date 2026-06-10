import { MockConnector } from '../core/mockConnector.js';

const TICKET_STATUS_COLORS = {
  New: '#f59e0b',
  Open: '#ef4444',
  Pending: '#0ea5e9',
  Solved: '#22c55e',
  Closed: '#64748b',
};

const PRIORITY_COLORS = {
  Low: '#64748b',
  Normal: '#0ea5e9',
  High: '#f59e0b',
  Urgent: '#ef4444',
};

export const zendesk = new MockConnector({
  id: 'zendesk',
  name: 'Zendesk',
  vendor: 'Zendesk, Inc.',
  category: 'Support',
  color: '#2dd4bf',
  icon: '🎧',
  description: 'Customer support — tickets and end users.',
  resources: [
    {
      key: 'tickets',
      label: 'Tickets',
      singular: 'Ticket',
      icon: '🎫',
      fields: [
        { key: 'subject', label: 'Subject', type: 'string', required: true, inTable: true },
        { key: 'requester', label: 'Requester', type: 'string', required: true, inTable: true },
        {
          key: 'priority',
          label: 'Priority',
          type: 'select',
          options: Object.keys(PRIORITY_COLORS),
          defaultValue: 'Normal',
          inTable: true,
          badgeColors: PRIORITY_COLORS,
        },
        { key: 'assignee', label: 'Assignee', type: 'string', readonly: true, inTable: true },
        {
          key: 'status',
          label: 'Status',
          type: 'select',
          options: Object.keys(TICKET_STATUS_COLORS),
          readonly: true,
          defaultValue: 'New',
          inTable: true,
          badgeColors: TICKET_STATUS_COLORS,
        },
        { key: 'description', label: 'Description', type: 'text' },
      ],
      actions: [
        {
          key: 'assign',
          label: 'Assign',
          params: [
            {
              key: 'agent',
              label: 'Agent',
              type: 'select',
              options: ['Sam Patel', 'Jess Wong', 'Andre Silva'],
              required: true,
            },
          ],
          visibleWhen: { field: 'status', in: ['New', 'Open', 'Pending'] },
        },
        {
          key: 'solve',
          label: 'Mark Solved',
          variant: 'success',
          params: [
            { key: 'resolution', label: 'Resolution Note', type: 'text', required: true },
          ],
          visibleWhen: { field: 'status', in: ['New', 'Open', 'Pending'] },
        },
        {
          key: 'close',
          label: 'Close Ticket',
          variant: 'danger',
          visibleWhen: { field: 'status', in: ['Solved'] },
        },
        {
          key: 'reopen',
          label: 'Reopen',
          visibleWhen: { field: 'status', in: ['Solved', 'Closed'] },
        },
      ],
    },
    {
      key: 'users',
      label: 'End Users',
      singular: 'End User',
      icon: '🙋',
      fields: [
        { key: 'name', label: 'Name', type: 'string', required: true, inTable: true },
        { key: 'email', label: 'Email', type: 'string', required: true, inTable: true },
        { key: 'organization', label: 'Organization', type: 'string', inTable: true },
        {
          key: 'role',
          label: 'Role',
          type: 'select',
          options: ['End user', 'Agent', 'Admin'],
          defaultValue: 'End user',
          inTable: true,
          badgeColors: { 'End user': '#64748b', Agent: '#0ea5e9', Admin: '#a855f7' },
        },
      ],
    },
  ],
  stats: [
    { label: 'Open Tickets', resource: 'tickets', filter: { field: 'status', equals: 'Open' } },
    { label: 'Urgent', resource: 'tickets', filter: { field: 'priority', equals: 'Urgent' } },
    { label: 'End Users', resource: 'users' },
  ],
});

zendesk
  .seed('tickets', [
    { subject: 'Cannot log in to portal', requester: 'elena@contoso.com', priority: 'High', assignee: 'Sam Patel', status: 'Open', description: 'User reports SSO loop after password reset.' },
    { subject: 'Invoice discrepancy for May', requester: 'ap@adventure-works.com', priority: 'Normal', assignee: '', status: 'New', description: 'Amount on INV-0030 does not match PO.' },
    { subject: 'VM performance degradation', requester: 'tom@adventure-works.com', priority: 'Urgent', assignee: 'Jess Wong', status: 'Pending', description: 'Latency spikes on hosted app since Monday.' },
    { subject: 'Feature request: export to CSV', requester: 'priya@tailspin.dev', priority: 'Low', assignee: 'Andre Silva', status: 'Solved', description: '' },
  ])
  .seed('users', [
    { name: 'Elena Vasquez', email: 'elena@contoso.com', organization: 'Contoso Ltd', role: 'End user' },
    { name: 'Tom Okafor', email: 'tom@adventure-works.com', organization: 'Adventure Works', role: 'End user' },
    { name: 'Sam Patel', email: 'sam@glassware.example', organization: 'Glassware', role: 'Agent' },
  ]);

zendesk.onAction('tickets', 'assign', (record, params) => {
  record.assignee = String(params.agent ?? '');
  if (record.status === 'New') record.status = 'Open';
  return { message: `Ticket "${record.subject}" assigned to ${params.agent}` };
});

zendesk.onAction('tickets', 'solve', (record, params) => {
  record.status = 'Solved';
  record.description = `${record.description ?? ''}\n\nResolution: ${params.resolution}`.trim();
  return { message: `Ticket "${record.subject}" solved` };
});

zendesk.onAction('tickets', 'close', (record) => {
  record.status = 'Closed';
  return { message: `Ticket "${record.subject}" closed` };
});

zendesk.onAction('tickets', 'reopen', (record) => {
  record.status = 'Open';
  return { message: `Ticket "${record.subject}" reopened` };
});
