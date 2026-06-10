import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { apiClient } from '../api';
import { useToast } from '../toast';
import { Modal } from '../components/Modal';
import { SchemaForm } from '../components/SchemaForm';
import { FieldValue } from '../components/FieldValue';
import type {
  ActionSchema,
  Connection,
  RecordData,
  ResourceSchema,
  Role,
} from '../types';

const POLL_MS = 4000;

export function ResourcePage({
  connections,
  role,
}: {
  connections: Connection[];
  role: Role;
}) {
  const { connectionId = '', resourceKey = '' } = useParams();
  const connection = connections.find((c) => c.id === connectionId);
  const resource = connection?.manifest.resources.find(
    (r) => r.key === resourceKey
  );

  if (!connection || !resource) {
    return (
      <div className="page">
        This app isn't connected. <Link to="/connections">Manage connections</Link>
      </div>
    );
  }
  return (
    <ResourceView
      key={`${connection.id}/${resource.key}`}
      connection={connection}
      resource={resource}
      canWrite={role !== 'viewer'}
    />
  );
}

function ResourceView({
  connection,
  resource,
  canWrite,
}: {
  connection: Connection;
  resource: ResourceSchema;
  canWrite: boolean;
}) {
  const toast = useToast();
  const accent = connection.manifest.color;
  const [records, setRecords] = useState<RecordData[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get('record');
  const [editing, setEditing] = useState(false);
  const [pendingAction, setPendingAction] = useState<ActionSchema | null>(null);

  const refresh = useCallback(async () => {
    try {
      setRecords(await apiClient.listRecords(connection.id, resource.key));
      setLoaded(true);
    } catch {
      // Keep showing last known data; polling will retry.
    }
  }, [connection.id, resource.key]);

  // Poll so simulated async transitions (VM provisioning, backup runs)
  // show up without a manual refresh.
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, POLL_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  const tableFields = resource.fields.filter((f) => f.inTable);
  const selected = records.find((r) => r.id === selectedId);

  const filtered = useMemo(() => {
    const q = filter.toLowerCase().trim();
    if (!q) return records;
    return records.filter((record) =>
      resource.fields.some((f) =>
        String(record[f.key] ?? '').toLowerCase().includes(q)
      )
    );
  }, [records, filter, resource.fields]);

  const selectRecord = (id: string | null) => {
    setEditing(false);
    setPendingAction(null);
    setSearchParams(id ? { record: id } : {}, { replace: true });
  };

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
      await refresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Request failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const visibleActions = (record: RecordData): ActionSchema[] =>
    canWrite
      ? (resource.actions ?? []).filter(
          (a) =>
            !a.visibleWhen || a.visibleWhen.in.includes(record[a.visibleWhen.field])
        )
      : [];

  const invoke = (
    record: RecordData,
    action: ActionSchema,
    params: Record<string, unknown>
  ) =>
    run(async () => {
      const result = await apiClient.invokeAction(
        connection.id,
        resource.key,
        record.id,
        action.key,
        params
      );
      toast(result.message);
      setPendingAction(null);
    });

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <div className="breadcrumb">
            <span className="connector-chip" style={{ color: accent }}>
              {connection.manifest.icon} {connection.name}
            </span>
            <span className="muted"> / </span>
            <span>{resource.label}</span>
          </div>
          <h1>
            {resource.icon} {resource.label}
          </h1>
          {resource.description && (
            <p className="muted">{resource.description}</p>
          )}
        </div>
        <div className="page-header-actions">
          <input
            className="filter-input"
            placeholder={`Filter ${resource.label.toLowerCase()}…`}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          {canWrite && resource.creatable !== false && (
            <button
              className="btn btn-primary"
              style={{ backgroundColor: accent }}
              onClick={() => setCreating(true)}
            >
              + New {resource.singular}
            </button>
          )}
        </div>
      </header>

      <div className="card">
        <table className="data-table">
          <thead>
            <tr>
              {tableFields.map((f) => (
                <th key={f.key}>{f.label}</th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody>
            {filtered.map((record) => (
              <tr key={record.id} onClick={() => selectRecord(record.id)}>
                {tableFields.map((f) => (
                  <td key={f.key}>
                    <FieldValue field={f} value={record[f.key]} />
                  </td>
                ))}
                <td className="row-actions">
                  {visibleActions(record)
                    .slice(0, 2)
                    .map((action) => (
                      <button
                        key={action.key}
                        className={`btn btn-sm btn-${action.variant ?? 'default'}`}
                        disabled={busy}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (action.params?.length) {
                            selectRecord(record.id);
                            setPendingAction(action);
                          } else {
                            invoke(record, action, {});
                          }
                        }}
                      >
                        {action.label}
                      </button>
                    ))}
                </td>
              </tr>
            ))}
            {loaded && filtered.length === 0 && (
              <tr>
                <td colSpan={tableFields.length + 1} className="empty-row">
                  No {resource.label.toLowerCase()} found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {creating && (
        <Modal
          title={`New ${resource.singular}`}
          subtitle={`${connection.name} · ${resource.label}`}
          onClose={() => setCreating(false)}
        >
          <SchemaForm
            fields={resource.fields}
            submitLabel={`Create ${resource.singular}`}
            accentColor={accent}
            busy={busy}
            onCancel={() => setCreating(false)}
            onSubmit={(values) =>
              run(async () => {
                await apiClient.createRecord(connection.id, resource.key, values);
                toast(`${resource.singular} created in ${connection.name}`);
                setCreating(false);
              })
            }
          />
        </Modal>
      )}

      {selected && !pendingAction && (
        <Modal
          title={
            <>
              {resource.icon}{' '}
              {String(
                resource.fields
                  .map((f) => selected[f.key])
                  .find((v) => typeof v === 'string' && v) ?? selected.id
              )}
            </>
          }
          subtitle={`${connection.name} · ${resource.singular} · ${selected.id}`}
          onClose={() => selectRecord(null)}
          wide
        >
          {editing ? (
            <SchemaForm
              fields={resource.fields}
              initial={selected}
              submitLabel="Save Changes"
              accentColor={accent}
              busy={busy}
              onCancel={() => setEditing(false)}
              onSubmit={(values) =>
                run(async () => {
                  await apiClient.updateRecord(
                    connection.id,
                    resource.key,
                    selected.id,
                    values
                  );
                  toast(`${resource.singular} updated`);
                  setEditing(false);
                })
              }
            />
          ) : (
            <>
              <dl className="detail-grid">
                {resource.fields.map((f) => (
                  <div key={f.key} className="detail-item">
                    <dt>{f.label}</dt>
                    <dd>
                      <FieldValue field={f} value={selected[f.key]} />
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="detail-actions">
                {visibleActions(selected).map((action) => (
                  <button
                    key={action.key}
                    className={`btn btn-${action.variant ?? 'default'}`}
                    disabled={busy}
                    onClick={() =>
                      action.params?.length
                        ? setPendingAction(action)
                        : invoke(selected, action, {})
                    }
                  >
                    {action.label}
                  </button>
                ))}
                <span className="spacer" />
                {canWrite && resource.editable !== false && (
                  <button className="btn" onClick={() => setEditing(true)}>
                    Edit
                  </button>
                )}
                {canWrite && resource.deletable !== false && (
                  <button
                    className="btn btn-danger"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        await apiClient.deleteRecord(
                          connection.id,
                          resource.key,
                          selected.id
                        );
                        toast(`${resource.singular} deleted`);
                        selectRecord(null);
                      })
                    }
                  >
                    Delete
                  </button>
                )}
              </div>
            </>
          )}
        </Modal>
      )}

      {selected && pendingAction && (
        <Modal
          title={pendingAction.label}
          subtitle={
            pendingAction.description ?? `${connection.name} · ${resource.singular}`
          }
          onClose={() => setPendingAction(null)}
        >
          <SchemaForm
            fields={pendingAction.params ?? []}
            submitLabel={pendingAction.label}
            accentColor={accent}
            busy={busy}
            onCancel={() => setPendingAction(null)}
            onSubmit={(params) => invoke(selected, pendingAction, params)}
          />
        </Modal>
      )}
    </div>
  );
}
