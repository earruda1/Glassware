import { MockConnector } from '../core/mockConnector.js';

const INVOICE_STATUS_COLORS = {
  Draft: '#64748b',
  'Awaiting Payment': '#f59e0b',
  Paid: '#22c55e',
  Voided: '#475569',
  Overdue: '#ef4444',
};

export const xero = new MockConnector({
  id: 'xero',
  name: 'Xero',
  vendor: 'Xero Limited',
  category: 'Accounting',
  color: '#13b5ea',
  icon: '🧾',
  description: 'Accounting — invoices, contacts and bills.',
  resources: [
    {
      key: 'invoices',
      label: 'Invoices',
      singular: 'Invoice',
      icon: '🧾',
      fields: [
        { key: 'number', label: 'Invoice #', type: 'string', required: true, placeholder: 'INV-0042', inTable: true },
        { key: 'contact', label: 'Contact', type: 'string', required: true, inTable: true },
        { key: 'amount', label: 'Amount', type: 'currency', required: true, inTable: true },
        { key: 'dueDate', label: 'Due Date', type: 'date', required: true, inTable: true },
        { key: 'reference', label: 'Reference', type: 'string' },
        {
          key: 'status',
          label: 'Status',
          type: 'select',
          options: Object.keys(INVOICE_STATUS_COLORS),
          readonly: true,
          defaultValue: 'Draft',
          inTable: true,
          badgeColors: INVOICE_STATUS_COLORS,
        },
      ],
      actions: [
        {
          key: 'send',
          label: 'Approve & Send',
          variant: 'success',
          params: [
            { key: 'email', label: 'Send To (email)', type: 'string', required: true },
          ],
          visibleWhen: { field: 'status', in: ['Draft'] },
        },
        {
          key: 'mark-paid',
          label: 'Mark as Paid',
          variant: 'success',
          visibleWhen: { field: 'status', in: ['Awaiting Payment', 'Overdue'] },
        },
        {
          key: 'void',
          label: 'Void Invoice',
          variant: 'danger',
          visibleWhen: { field: 'status', in: ['Draft', 'Awaiting Payment'] },
        },
      ],
    },
    {
      key: 'contacts',
      label: 'Contacts',
      singular: 'Contact',
      icon: '🏢',
      fields: [
        { key: 'name', label: 'Name', type: 'string', required: true, inTable: true },
        { key: 'email', label: 'Email', type: 'string', inTable: true },
        {
          key: 'type',
          label: 'Type',
          type: 'select',
          options: ['Customer', 'Supplier'],
          defaultValue: 'Customer',
          inTable: true,
          badgeColors: { Customer: '#0ea5e9', Supplier: '#a855f7' },
        },
        { key: 'taxNumber', label: 'Tax Number', type: 'string' },
      ],
    },
    {
      key: 'bills',
      label: 'Bills',
      singular: 'Bill',
      icon: '📨',
      fields: [
        { key: 'supplier', label: 'Supplier', type: 'string', required: true, inTable: true },
        { key: 'amount', label: 'Amount', type: 'currency', required: true, inTable: true },
        { key: 'dueDate', label: 'Due Date', type: 'date', inTable: true },
        {
          key: 'status',
          label: 'Status',
          type: 'select',
          options: ['Awaiting Approval', 'Approved', 'Paid'],
          readonly: true,
          defaultValue: 'Awaiting Approval',
          inTable: true,
          badgeColors: { 'Awaiting Approval': '#f59e0b', Approved: '#0ea5e9', Paid: '#22c55e' },
        },
      ],
      actions: [
        {
          key: 'approve',
          label: 'Approve',
          variant: 'success',
          visibleWhen: { field: 'status', in: ['Awaiting Approval'] },
        },
        {
          key: 'pay',
          label: 'Pay Bill',
          variant: 'success',
          visibleWhen: { field: 'status', in: ['Approved'] },
        },
      ],
    },
  ],
  stats: [
    { label: 'Outstanding', resource: 'invoices', format: 'sum', sumField: 'amount', filter: { field: 'status', equals: 'Awaiting Payment' } },
    { label: 'Overdue Invoices', resource: 'invoices', filter: { field: 'status', equals: 'Overdue' } },
    { label: 'Contacts', resource: 'contacts' },
  ],
});

xero
  .seed('invoices', [
    { number: 'INV-0031', contact: 'Contoso Ltd', amount: 12400, dueDate: '2026-06-20', reference: 'May services', status: 'Awaiting Payment' },
    { number: 'INV-0030', contact: 'Adventure Works', amount: 5600, dueDate: '2026-05-30', reference: '', status: 'Overdue' },
    { number: 'INV-0029', contact: 'Tailspin Cloud', amount: 1800, dueDate: '2026-05-15', reference: 'Pilot setup', status: 'Paid' },
  ])
  .seed('contacts', [
    { name: 'Contoso Ltd', email: 'accounts@contoso.com', type: 'Customer', taxNumber: 'GB123456789' },
    { name: 'Adventure Works', email: 'ap@adventure-works.com', type: 'Customer', taxNumber: '' },
    { name: 'Datacenter Power Co', email: 'billing@dcpower.example', type: 'Supplier', taxNumber: 'US98-7654321' },
  ])
  .seed('bills', [
    { supplier: 'Datacenter Power Co', amount: 9300, dueDate: '2026-06-25', status: 'Awaiting Approval' },
    { supplier: 'Broadcom (VMware)', amount: 41000, dueDate: '2026-07-01', status: 'Approved' },
  ]);

xero.onAction('invoices', 'send', (record, params) => {
  record.status = 'Awaiting Payment';
  return { message: `Invoice ${record.number} sent to ${params.email}` };
});

xero.onAction('invoices', 'mark-paid', (record) => {
  record.status = 'Paid';
  return { message: `Invoice ${record.number} marked as paid` };
});

xero.onAction('invoices', 'void', (record) => {
  record.status = 'Voided';
  return { message: `Invoice ${record.number} voided` };
});

xero.onAction('bills', 'approve', (record) => {
  record.status = 'Approved';
  return { message: `Bill from ${record.supplier} approved` };
});

xero.onAction('bills', 'pay', (record) => {
  record.status = 'Paid';
  return { message: `Bill from ${record.supplier} paid` };
});
