import { useState, type FormEvent } from 'react';
import type { FieldSchema } from '../types';

/**
 * A form generated entirely from a list of field schemas. Used for record
 * create/edit and for action parameter dialogs — no app-specific form code
 * exists anywhere in the app.
 */
export function SchemaForm({
  fields,
  initial,
  submitLabel,
  accentColor,
  busy,
  onSubmit,
  onCancel,
}: {
  fields: FieldSchema[];
  initial?: Record<string, unknown>;
  submitLabel: string;
  accentColor: string;
  busy?: boolean;
  onSubmit: (values: Record<string, unknown>) => void;
  onCancel: () => void;
}) {
  const editable = fields.filter((f) => !f.readonly);
  const [values, setValues] = useState<Record<string, unknown>>(() => {
    const v: Record<string, unknown> = {};
    for (const field of editable) {
      v[field.key] = initial?.[field.key] ?? field.defaultValue ?? '';
    }
    return v;
  });

  const set = (key: string, value: unknown) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const out: Record<string, unknown> = {};
    for (const field of editable) {
      let value = values[field.key];
      if (field.type === 'number' || field.type === 'currency') {
        value = value === '' ? undefined : Number(value);
      }
      if (value !== undefined) out[field.key] = value;
    }
    onSubmit(out);
  };

  return (
    <form className="schema-form" onSubmit={handleSubmit}>
      {editable.map((field) => (
        <label key={field.key} className="form-field">
          <span className="form-label">
            {field.label}
            {field.required && <span className="required">*</span>}
          </span>
          {field.type === 'text' ? (
            <textarea
              value={String(values[field.key] ?? '')}
              placeholder={field.placeholder}
              required={field.required}
              rows={3}
              onChange={(e) => set(field.key, e.target.value)}
            />
          ) : field.type === 'select' ? (
            <select
              value={String(values[field.key] ?? '')}
              required={field.required}
              onChange={(e) => set(field.key, e.target.value)}
            >
              <option value="" disabled>
                Select…
              </option>
              {(field.options ?? []).map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          ) : field.type === 'boolean' ? (
            <input
              type="checkbox"
              checked={Boolean(values[field.key])}
              onChange={(e) => set(field.key, e.target.checked)}
            />
          ) : (
            <input
              type={
                field.type === 'number' || field.type === 'currency'
                  ? 'number'
                  : field.type === 'date'
                    ? 'date'
                    : 'text'
              }
              value={String(values[field.key] ?? '')}
              placeholder={field.placeholder}
              required={field.required}
              onChange={(e) => set(field.key, e.target.value)}
            />
          )}
        </label>
      ))}
      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button
          type="submit"
          className="btn btn-primary"
          style={{ backgroundColor: accentColor }}
          disabled={busy}
        >
          {busy ? 'Working…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
