import { useEffect, useRef, useState } from 'react';
import { NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import { apiClient } from './api';
import { ToastProvider } from './toast';
import { Dashboard } from './pages/Dashboard';
import { ResourcePage } from './pages/ResourcePage';
import type { ConnectorManifest, SearchResult } from './types';

export default function App() {
  const [connectors, setConnectors] = useState<ConnectorManifest[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .connectors()
      .then(setConnectors)
      .catch((err) => setError(err.message));
  }, []);

  if (error) {
    return (
      <div className="boot-error">
        Could not reach the Glassware server: {error}
      </div>
    );
  }
  if (!connectors) {
    return <div className="boot-loading">Loading connectors…</div>;
  }

  return (
    <ToastProvider>
      <div className="layout">
        <Sidebar connectors={connectors} />
        <div className="main">
          <TopBar />
          <Routes>
            <Route path="/" element={<Dashboard connectors={connectors} />} />
            <Route
              path="/apps/:connectorId/:resourceKey"
              element={<ResourcePage connectors={connectors} />}
            />
          </Routes>
        </div>
      </div>
    </ToastProvider>
  );
}

function Sidebar({ connectors }: { connectors: ConnectorManifest[] }) {
  return (
    <nav className="sidebar">
      <NavLink to="/" className="brand">
        <span className="brand-mark">◈</span> Glassware
      </NavLink>
      <NavLink to="/" className="nav-overview" end>
        📊 Overview
      </NavLink>
      {connectors.map((connector) => (
        <div key={connector.id} className="nav-group">
          <div className="nav-group-title" style={{ color: connector.color }}>
            <span>{connector.icon}</span> {connector.name}
          </div>
          {connector.resources.map((resource) => (
            <NavLink
              key={resource.key}
              to={`/apps/${connector.id}/${resource.key}`}
              className="nav-item"
              style={({ isActive }) =>
                isActive
                  ? { borderLeftColor: connector.color, color: '#f1f5f9' }
                  : undefined
              }
            >
              {resource.icon} {resource.label}
            </NavLink>
          ))}
        </div>
      ))}
    </nav>
  );
}

function TopBar() {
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
                    `/apps/${result.connectorId}/${result.resource}?record=${result.record.id}`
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
    </div>
  );
}
