import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient } from '../api';
import type { Connection, DashboardData, Session } from '../types';

const currencyFormat = new Intl.NumberFormat(undefined, {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

export function Dashboard({
  connections,
  session,
}: {
  connections: Connection[];
  session: Session;
}) {
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      apiClient
        .dashboard()
        .then((d) => !cancelled && setData(d))
        .catch(() => {});
    load();
    const timer = setInterval(load, 5000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [connections.length]);

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>Overview</h1>
          <p className="muted">
            {session.tenant.name} · {connections.length} connected app
            {connections.length === 1 ? '' : 's'} · one pane of glass
          </p>
        </div>
      </header>

      {connections.length === 0 && (
        <div className="card empty-state">
          <h3>Welcome to Glassware 👋</h3>
          <p className="muted">
            Nothing is connected yet. Head to{' '}
            <Link to="/connections">Connections</Link> and add your first app —
            the interface will adapt automatically.
          </p>
        </div>
      )}

      <div className="dash-grid">
        {data?.connectors.map((c) => {
          const connection = connections.find((x) => x.id === c.connectionId);
          return (
            <div
              key={c.connectionId}
              className="card dash-card"
              style={{ borderTopColor: c.color }}
            >
              <div className="dash-card-header">
                <span className="dash-icon">{c.icon}</span>
                <div>
                  <h3>{c.name}</h3>
                  <span className="muted">{c.category}</span>
                </div>
              </div>
              <div className="dash-stats">
                {c.stats.map((stat) => (
                  <div key={stat.label} className="dash-stat">
                    <div className="dash-stat-value">
                      {stat.format === 'sum'
                        ? currencyFormat.format(stat.value)
                        : stat.value.toLocaleString()}
                    </div>
                    <div className="dash-stat-label">{stat.label}</div>
                  </div>
                ))}
              </div>
              <div className="dash-links">
                {connection?.manifest.resources.map((r) => (
                  <Link
                    key={r.key}
                    to={`/conn/${c.connectionId}/${r.key}`}
                    className="dash-link"
                  >
                    {r.icon} {r.label}
                  </Link>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {connections.length > 0 && (
        <div className="card activity-card">
          <h3>Recent Activity</h3>
          {data && data.activity.length === 0 && (
            <p className="muted">
              No activity yet — create a record or run an action in any app.
            </p>
          )}
          <ul className="activity-list">
            {data?.activity.map((entry) => (
              <li key={entry.id}>
                <span
                  className="activity-source"
                  style={{ color: entry.connectorColor }}
                >
                  {entry.connectorIcon} {entry.connectorName}
                </span>
                <span className="activity-message">{entry.message}</span>
                <span className="activity-time muted">
                  {new Date(entry.time).toLocaleTimeString()}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
