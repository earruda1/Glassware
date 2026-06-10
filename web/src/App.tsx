import { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, Route, Routes, useNavigate, useLocation } from 'react-router-dom';
import { apiClient } from './api';
import { ToastProvider } from './toast';
import { AuthPage } from './pages/AuthPage';
import { Dashboard } from './pages/Dashboard';
import { ResourcePage } from './pages/ResourcePage';
import { ConnectionsPage } from './pages/ConnectionsPage';
import { TeamPage } from './pages/TeamPage';
import type { Connection, SearchResult, Session } from './types';

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [connections, setConnections] = useState<Connection[] | null>(null);
  const [navOpen, setNavOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    apiClient.me().then(setSession);
  }, []);

  const refreshConnections = useCallback(() => {
    apiClient.connections().then(setConnections).catch(() => {});
  }, []);

  useEffect(() => {
    if (session) refreshConnections();
  }, [session, refreshConnections]);

  if (session === undefined) {
    return <div className="boot-loading">Loading…</div>;
  }
  if (session === null) {
    return (
      <ToastProvider>
        <AuthPage
          onAuthed={(s) => {
            setSession(s);
            // A fresh session always starts at the overview, not whatever
            // route the previous user signed out from.
            if (location.pathname !== '/') navigate('/');
          }}
        />
      </ToastProvider>
    );
  }
  if (!connections) {
    return <div className="boot-loading">Loading workspace…</div>;
  }

  const logout = async () => {
    await apiClient.logout();
    setSession(null);
    setConnections(null);
    navigate('/');
  };

  return (
    <ToastProvider>
      <div className="layout">
        {navOpen && (
          <div className="nav-backdrop" onClick={() => setNavOpen(false)} />
        )}
        <Sidebar
          connections={connections}
          session={session}
          open={navOpen}
          onNavigate={() => setNavOpen(false)}
        />
        <div className="main">
          <TopBar
            session={session}
            onMenu={() => setNavOpen((v) => !v)}
            onLogout={logout}
          />
          <Routes>
            <Route
              path="/"
              element={<Dashboard connections={connections} session={session} />}
            />
            <Route
              path="/conn/:connectionId/:resourceKey"
              element={
                <ResourcePage connections={connections} role={session.role} />
              }
            />
            <Route
              path="/connections"
              element={
                <ConnectionsPage
                  connections={connections}
                  role={session.role}
                  onChanged={refreshConnections}
                />
              }
            />
            <Route path="/team" element={<TeamPage session={session} />} />
          </Routes>
        </div>
      </div>
    </ToastProvider>
  );
}

function Sidebar({
  connections,
  session,
  open,
  onNavigate,
}: {
  connections: Connection[];
  session: Session;
  open: boolean;
  onNavigate: () => void;
}) {
  return (
    <nav className={`sidebar ${open ? 'sidebar-open' : ''}`}>
      <NavLink to="/" className="brand" onClick={onNavigate}>
        <span className="brand-mark">◈</span> Glassware
      </NavLink>
      <div className="tenant-name">{session.tenant.name}</div>
      <NavLink to="/" className="nav-overview" end onClick={onNavigate}>
        📊 Overview
      </NavLink>
      <NavLink to="/connections" className="nav-overview" onClick={onNavigate}>
        🔌 Connections
      </NavLink>
      <NavLink to="/team" className="nav-overview" onClick={onNavigate}>
        👥 Team
      </NavLink>
      {connections.map((connection) => (
        <div key={connection.id} className="nav-group">
          <div
            className="nav-group-title"
            style={{ color: connection.manifest.color }}
          >
            <span>{connection.manifest.icon}</span> {connection.name}
          </div>
          {connection.manifest.resources.map((resource) => (
            <NavLink
              key={resource.key}
              to={`/conn/${connection.id}/${resource.key}`}
              className="nav-item"
              onClick={onNavigate}
              style={({ isActive }) =>
                isActive
                  ? {
                      borderLeftColor: connection.manifest.color,
                      color: '#f1f5f9',
                    }
                  : undefined
              }
            >
              {resource.icon} {resource.label}
            </NavLink>
          ))}
        </div>
      ))}
      {connections.length === 0 && (
        <div className="nav-empty muted">
          No apps connected yet — head to Connections to add your first.
        </div>
      )}
    </nav>
  );
}

function TopBar({
  session,
  onMenu,
  onLogout,
}: {
  session: Session;
  onMenu: () => void;
  onLogout: () => void;
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const debounce = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    clearTimeout(debounce.current);
    if (!query.trim()) {
      setResults(null);
      return;
    }
    debounce.current = setTimeout(() => {
      apiClient
        .search(query)
        .then(setResults)
        .catch(() => setResults([]));
    }, 250);
    return () => clearTimeout(debounce.current);
  }, [query]);

  return (
    <div className="topbar">
      <button className="menu-btn" onClick={onMenu} aria-label="Menu">
        ☰
      </button>
      <div className="search-wrap">
        <input
          className="search-input"
          placeholder="Search everything — leads, VMs, invoices, tickets…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {results && (
          <div className="search-results">
            {results.length === 0 && (
              <div className="search-empty muted">No matches.</div>
            )}
            {results.map((result, i) => (
              <button
                key={i}
                className="search-result"
                onClick={() => {
                  setQuery('');
                  setResults(null);
                  navigate(
                    `/conn/${result.connectionId}/${result.resource}?record=${result.record.id}`
                  );
                }}
              >
                <span
                  className="search-source"
                  style={{ color: result.connectorColor }}
                >
                  {result.connectorIcon} {result.connectorName}
                </span>
                <span className="search-title">{String(result.title)}</span>
                <span className="muted">{result.resourceLabel}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="user-chip">
        <span className="user-name">
          {session.user.name}
          <span className={`badge role-${session.role}`}>{session.role}</span>
        </span>
        <button className="btn btn-sm" onClick={onLogout}>
          Sign out
        </button>
      </div>
    </div>
  );
}
