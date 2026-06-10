import { useState, type FormEvent } from 'react';
import { apiClient } from '../api';
import type { Session } from '../types';

export function AuthPage({ onAuthed }: { onAuthed: (s: Session) => void }) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [joinExisting, setJoinExisting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    orgName: '',
    inviteCode: '',
  });

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const session =
        mode === 'login'
          ? await apiClient.login(form.email, form.password)
          : await apiClient.signup({
              name: form.name,
              email: form.email,
              password: form.password,
              orgName: joinExisting ? undefined : form.orgName,
              inviteCode: joinExisting ? form.inviteCode : undefined,
            });
      onAuthed(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <span className="brand-mark">◈</span> Glassware
        </div>
        <p className="muted auth-tagline">
          One pane of glass for every app your team runs.
        </p>
        <div className="auth-tabs">
          <button
            className={mode === 'login' ? 'auth-tab active' : 'auth-tab'}
            onClick={() => setMode('login')}
          >
            Sign in
          </button>
          <button
            className={mode === 'signup' ? 'auth-tab active' : 'auth-tab'}
            onClick={() => setMode('signup')}
          >
            Create account
          </button>
        </div>
        <form className="schema-form" onSubmit={submit}>
          {mode === 'signup' && (
            <label className="form-field">
              <span className="form-label">Your name</span>
              <input value={form.name} onChange={set('name')} required />
            </label>
          )}
          <label className="form-field">
            <span className="form-label">Email</span>
            <input
              type="email"
              value={form.email}
              onChange={set('email')}
              required
            />
          </label>
          <label className="form-field">
            <span className="form-label">Password</span>
            <input
              type="password"
              value={form.password}
              onChange={set('password')}
              minLength={mode === 'signup' ? 8 : undefined}
              required
            />
          </label>
          {mode === 'signup' &&
            (joinExisting ? (
              <label className="form-field">
                <span className="form-label">Invite code</span>
                <input
                  value={form.inviteCode}
                  onChange={set('inviteCode')}
                  placeholder="e.g. 234a2d44"
                  required
                />
              </label>
            ) : (
              <label className="form-field">
                <span className="form-label">Organization name</span>
                <input
                  value={form.orgName}
                  onChange={set('orgName')}
                  placeholder="Acme Corp"
                  required
                />
              </label>
            ))}
          {mode === 'signup' && (
            <button
              type="button"
              className="auth-switch"
              onClick={() => setJoinExisting((v) => !v)}
            >
              {joinExisting
                ? '← Create a new organization instead'
                : 'Have an invite code? Join an existing organization →'}
            </button>
          )}
          {error && <div className="auth-error">{error}</div>}
          <button className="btn btn-primary auth-submit" disabled={busy}>
            {busy
              ? 'Working…'
              : mode === 'login'
                ? 'Sign in'
                : joinExisting
                  ? 'Join organization'
                  : 'Create organization'}
          </button>
        </form>
      </div>
    </div>
  );
}
