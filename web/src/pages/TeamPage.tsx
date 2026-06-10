import { useEffect, useState } from 'react';
import { apiClient } from '../api';
import { useToast } from '../toast';
import type { Member, Role, Session } from '../types';

const ROLE_DESCRIPTIONS: Record<Role, string> = {
  admin: 'Manage connections, invite members, full access',
  operator: 'Create records and run actions in connected apps',
  viewer: 'Read-only access to all connected apps',
};

export function TeamPage({ session }: { session: Session }) {
  const toast = useToast();
  const [members, setMembers] = useState<Member[]>([]);
  const [inviteRole, setInviteRole] = useState<Role>('operator');
  const [invite, setInvite] = useState<{ code: string; role: Role } | null>(null);
  const [busy, setBusy] = useState(false);
  const isAdmin = session.role === 'admin';

  useEffect(() => {
    apiClient.members().then(setMembers).catch(() => {});
  }, []);

  const generate = async () => {
    setBusy(true);
    try {
      setInvite(await apiClient.createInvite(inviteRole));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to create invite', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>Team</h1>
          <p className="muted">{session.tenant.name}</p>
        </div>
      </header>

      <div className="card">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
            </tr>
          </thead>
          <tbody>
            {members.map((member) => (
              <tr key={member.id} style={{ cursor: 'default' }}>
                <td>
                  {member.name}
                  {member.id === session.user.id && (
                    <span className="muted"> (you)</span>
                  )}
                </td>
                <td>{member.email}</td>
                <td>
                  <span className={`badge role-${member.role}`}>{member.role}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isAdmin && (
        <div className="card invite-card">
          <h3>Invite teammates</h3>
          <p className="muted">
            Generate an invite code; teammates use it on the sign-up screen to
            join {session.tenant.name}.
          </p>
          <div className="invite-row">
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as Role)}
            >
              <option value="admin">Admin</option>
              <option value="operator">Operator</option>
              <option value="viewer">Viewer</option>
            </select>
            <button className="btn btn-primary" disabled={busy} onClick={generate}>
              Generate invite code
            </button>
          </div>
          <p className="muted">{ROLE_DESCRIPTIONS[inviteRole]}</p>
          {invite && (
            <div className="invite-code">
              Invite code ({invite.role}): <code>{invite.code}</code>
              <button
                className="btn btn-sm"
                onClick={() => {
                  navigator.clipboard?.writeText(invite.code);
                  toast('Invite code copied');
                }}
              >
                Copy
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
