import type { FieldSchema } from '../types';

const currencyFormat = new Intl.NumberFormat(undefined, {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

export function FieldValue({
  field,
  value,
}: {
  field: FieldSchema;
  value: unknown;
}) {
  if (value === undefined || value === null || value === '') {
    return <span className="muted">—</span>;
  }
  if (field.badgeColors) {
    const color = field.badgeColors[String(value)] ?? '#64748b';
    return (
      <span className="badge" style={{ backgroundColor: `${color}22`, color }}>
        <span className="badge-dot" style={{ backgroundColor: color }} />
        {String(value)}
      </span>
    );
  }
  switch (field.type) {
    case 'currency':
      return <span className="num">{currencyFormat.format(Number(value))}</span>;
    case 'number':
      return <span className="num">{Number(value).toLocaleString()}</span>;
    case 'boolean':
      return <span>{value ? 'Yes' : 'No'}</span>;
    default:
      return <span>{String(value)}</span>;
  }
}
