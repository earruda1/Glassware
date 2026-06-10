import { MockConnector } from '../core/mockConnector.js';

const STAGE_COLORS = {
  Prospecting: '#64748b',
  Qualification: '#0ea5e9',
  Proposal: '#f59e0b',
  Negotiation: '#a855f7',
  'Closed Won': '#22c55e',
  'Closed Lost': '#ef4444',
};

export const salesforce = new MockConnector({
  id: 'salesforce',
  name: 'Salesforce',
  vendor: 'Salesforce, Inc.',
  category: 'CRM',
  color: '#00a1e0',
  icon: '☁️',
  description: 'Customer relationship management — leads, accounts and opportunities.',
  resources: [
    {
      key: 'leads',
      label: 'Leads',
      singular: 'Lead',
      icon: '🎯',
      fields: [
        { key: 'name', label: 'Name', type: 'string', required: true, inTable: true },
        { key: 'company', label: 'Company', type: 'string', required: true, inTable: true },
        { key: 'email', label: 'Email', type: 'string', inTable: true },
        { key: 'phone', label: 'Phone', type: 'string' },
        {
          key: 'source',
          label: 'Lead Source',
          type: 'select',
          options: ['Web', 'Referral', 'Event', 'Cold Call', 'Partner'],
          inTable: true,
        },
        {
          key: 'status',
          label: 'Status',
          type: 'select',
          options: ['New', 'Working', 'Nurturing', 'Converted'],
          defaultValue: 'New',
          readonly: true,
          inTable: true,
          badgeColors: {
            New: '#0ea5e9',
            Working: '#f59e0b',
            Nurturing: '#a855f7',
            Converted: '#22c55e',
          },
        },
      ],
      actions: [
        {
          key: 'convert',
          label: 'Convert Lead',
          description: 'Convert this lead into a contact and account.',
          variant: 'success',
          visibleWhen: { field: 'status', in: ['New', 'Working', 'Nurturing'] },
        },
        {
          key: 'mark-working',
          label: 'Mark as Working',
          visibleWhen: { field: 'status', in: ['New', 'Nurturing'] },
        },
      ],
    },
    {
      key: 'contacts',
      label: 'Contacts',
      singular: 'Contact',
      icon: '👤',
      fields: [
        { key: 'name', label: 'Name', type: 'string', required: true, inTable: true },
        { key: 'account', label: 'Account', type: 'string', inTable: true },
        { key: 'email', label: 'Email', type: 'string', inTable: true },
        { key: 'title', label: 'Title', type: 'string', inTable: true },
        { key: 'phone', label: 'Phone', type: 'string' },
      ],
    },
    {
      key: 'opportunities',
      label: 'Opportunities',
      singular: 'Opportunity',
      icon: '💰',
      fields: [
        { key: 'name', label: 'Opportunity Name', type: 'string', required: true, inTable: true },
        { key: 'account', label: 'Account', type: 'string', required: true, inTable: true },
        { key: 'amount', label: 'Amount', type: 'currency', required: true, inTable: true },
        { key: 'closeDate', label: 'Close Date', type: 'date', inTable: true },
        {
          key: 'stage',
          label: 'Stage',
          type: 'select',
          options: Object.keys(STAGE_COLORS),
          defaultValue: 'Prospecting',
          inTable: true,
          badgeColors: STAGE_COLORS,
        },
        { key: 'notes', label: 'Notes', type: 'text' },
      ],
      actions: [
        {
          key: 'close-won',
          label: 'Close Won',
          variant: 'success',
          visibleWhen: { field: 'stage', in: ['Prospecting', 'Qualification', 'Proposal', 'Negotiation'] },
        },
        {
          key: 'close-lost',
          label: 'Close Lost',
          variant: 'danger',
          params: [
            { key: 'reason', label: 'Loss Reason', type: 'text', required: true },
          ],
          visibleWhen: { field: 'stage', in: ['Prospecting', 'Qualification', 'Proposal', 'Negotiation'] },
        },
      ],
    },
  ],
  stats: [
    { label: 'Open Leads', resource: 'leads', filter: { field: 'status', equals: 'New' } },
    { label: 'Contacts', resource: 'contacts' },
    { label: 'Pipeline Value', resource: 'opportunities', format: 'sum', sumField: 'amount' },
  ],
});

salesforce
  .seed('leads', [
    { name: 'Dana Whitfield', company: 'Northwind Traders', email: 'dana@northwind.com', phone: '+1 415 555 0184', source: 'Web', status: 'New' },
    { name: 'Marcus Chen', company: 'Fabrikam Robotics', email: 'mchen@fabrikam.io', phone: '+1 206 555 0142', source: 'Event', status: 'Working' },
    { name: 'Priya Raman', company: 'Tailspin Cloud', email: 'priya@tailspin.dev', phone: '+44 20 555 0199', source: 'Referral', status: 'Nurturing' },
  ])
  .seed('contacts', [
    { name: 'Elena Vasquez', account: 'Contoso Ltd', email: 'elena@contoso.com', title: 'VP Operations', phone: '+1 312 555 0123' },
    { name: 'Tom Okafor', account: 'Adventure Works', email: 'tom@adventure-works.com', title: 'IT Director', phone: '+1 646 555 0177' },
  ])
  .seed('opportunities', [
    { name: 'Contoso — Platform Renewal', account: 'Contoso Ltd', amount: 120000, closeDate: '2026-07-15', stage: 'Negotiation', notes: 'Multi-year renewal, legal review in progress.' },
    { name: 'Adventure Works — Expansion', account: 'Adventure Works', amount: 64000, closeDate: '2026-08-01', stage: 'Proposal', notes: '' },
    { name: 'Tailspin — Pilot', account: 'Tailspin Cloud', amount: 18000, closeDate: '2026-06-30', stage: 'Qualification', notes: 'Pilot for 50 seats.' },
  ]);

salesforce.onAction('leads', 'convert', async (record, _params, connector) => {
  record.status = 'Converted';
  await connector.create('contacts', {
    name: record.name,
    account: record.company,
    email: record.email,
    phone: record.phone,
    title: '',
  });
  return {
    message: `Converted lead "${record.name}" — contact created under ${record.company}`,
  };
});

salesforce.onAction('leads', 'mark-working', (record) => {
  record.status = 'Working';
  return { message: `Lead "${record.name}" marked as Working` };
});

salesforce.onAction('opportunities', 'close-won', (record) => {
  record.stage = 'Closed Won';
  return { message: `Opportunity "${record.name}" closed won 🎉` };
});

salesforce.onAction('opportunities', 'close-lost', (record, params) => {
  record.stage = 'Closed Lost';
  record.notes = `Lost: ${params.reason ?? 'no reason given'}`;
  return { message: `Opportunity "${record.name}" closed lost` };
});
