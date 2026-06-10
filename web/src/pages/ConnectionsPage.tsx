import { useEffect, useState } from 'react';
import { apiClient } from '../api';
import { useToast } from '../toast';
import { Modal } from '../components/Modal';
import type { Connection, ConnectorManifest, Role } from '../types';

export function ConnectionsPage({
  connections,
  role,
  onChanged,
}: {
  connections: Connection[];
  role: Role;
  onChanged: () => void;
}) {
  const toast = useToast();
  const [catalog, setCatalog] = useState<ConnectorManifest[]>([]);
  const [connecting, setConnecting] = useState<ConnectorManifest | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const isAdmin = role === 'admin';

  useEffect(() => {
    apiClient.catalog().then(setCatalog).catch(() => {});
  }, []);

  const connect = async () => {
    if (!connecting) return;
    setBusy(true);
    try {
      await apiClient.createConnection(connecting.id, name || connecting.name);
      toast(`${connecting.name} connected — demo data loaded`);
      setConnecting(null);
      onChanged();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to connect', 'error');
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async (connection: Connection) => {
    setBusy(true);
    try {
      await apiClient.deleteConnection(connection.id);
      toast(`${connection.name} disconnected`);
      onChanged();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to disconnect', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>Connections</h1>
          <p className="muted">
            Connect the apps your organization uses — the interface adapts
            automatically.
          </p>
        </div>
      </header>

      {connections.length > 0 && (
        <>
          <h3 className="section-title">Connected</h3>
          <div className="dash-grid">
            {connections.map((connection) => (
              <div
                key={connection.id}
                className="card dash-card"
                style={{ borderTopColor: connection.manifest.color }}
              >
                <div className="dash-card-header">
                  <span className="dash-icon">{connection.manifest.icon}</span>
                  <div>
                    <h3>{connection.name}</h3>
                    <span className="muted">
                      {connection.manifest.name} · {connection.manifest.category}
                      {' · '}
                      <span className="demo-badge">demo data</span>
                    </span>
                  </div>
                </div>
                <p className="muted">{connection.manifest.description}</p>
                {isAdmin && (
                  <div>
                    <button
                      className="btn btn-danger btn-sm"
                      disabled={busy}
                      onClick={() => disconnect(connection)}
                    >
                      Disconnect
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      <h3 className="section-title">Available in the catalog</h3>
      <div className="dash-grid">
        {catalog.map((manifest) => (
          <div
            key={manifest.id}
            className="card dash-card"
            style={{ borderTopColor: manifest.color }}
          >
            <div className="dash-card-header">
              <span className="dash-icon">{manifest.icon}</span>
              <div>
                <h3>{manifest.name}</h3>
                <span className="muted">
                  {manifest.vendor} · {manifest.category}
                </span>
              </div>
            </div>
            <p className="muted">{manifest.description}</p>
            {isAdmin ? (
              <div>
                <button
                  className="btn btn-primary btn-sm"
                  style={{ backgroundColor: manifest.color }}
                  onClick={() => {
                    setConnecting(manifest);
                    setName('');
                  }}
                >
                  + Connect
                </button>
              </div>
            ) : (
              <span className="muted">Ask an admin to connect this app.</span>
            )}
          </div>
        ))}
      </div>

      {connecting && (
        <Modal
          title={`Connect ${connecting.name}`}
          subtitle="Phase 1 creates a demo instance with sample data. Real credential/OAuth setup arrives with live connectors."
          onClose={() => setConnecting(null)}
        >
          <div className="schema-form">
            <label className="form-field">
              <span className="form-label">Connection name</span>
              <input
                value={name}
                placeholder={connecting.name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <div className="form-actions">
              <button className="btn" onClick={() => setConnecting(null)}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                style={{ backgroundColor: connecting.color }}
                disabled={busy}
                onClick={connect}
              >
                {busy ? 'Connecting…' : 'Connect'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
