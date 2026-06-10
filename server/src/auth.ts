import { Router, type NextFunction, type Request, type Response } from 'express';
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { db, sessionSecret } from './db.js';
import { HttpError } from './core/mockConnector.js';

export type Role = 'admin' | 'operator' | 'viewer';
const ROLE_RANK: Record<Role, number> = { viewer: 0, operator: 1, admin: 2 };

export interface AuthContext {
  userId: string;
  email: string;
  name: string;
  tenantId: string;
  tenantName: string;
  role: Role;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

const SESSION_COOKIE = 'gw_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// ---------- Passwords (scrypt; no plaintext ever stored) ----------

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  const candidate = scryptSync(password, salt, 64);
  return timingSafeEqual(candidate, Buffer.from(hash, 'hex'));
}

// ---------- Signed session tokens (HMAC; swappable for Clerk/Auth0) ----------

function sign(payload: { uid: string; exp: number }): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const mac = createHmac('sha256', sessionSecret()).update(body).digest('base64url');
  return `${body}.${mac}`;
}

function verify(token: string): { uid: string; exp: number } | null {
  const [body, mac] = token.split('.');
  if (!body || !mac) return null;
  const expected = createHmac('sha256', sessionSecret()).update(body).digest('base64url');
  if (
    mac.length !== expected.length ||
    !timingSafeEqual(Buffer.from(mac), Buffer.from(expected))
  ) {
    return null;
  }
  const payload = JSON.parse(Buffer.from(body, 'base64url').toString());
  if (typeof payload.uid !== 'string' || Date.now() > payload.exp) return null;
  return payload;
}

function readCookie(req: Request, name: string): string | undefined {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

function setSession(res: Response, userId: string): void {
  const token = sign({ uid: userId, exp: Date.now() + SESSION_TTL_MS });
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_TTL_MS / 1000}`
  );
}

// ---------- Lookup ----------

function contextForUser(userId: string): AuthContext | null {
  const row = db
    .prepare(
      `SELECT u.id AS userId, u.email, u.name, m.role,
              t.id AS tenantId, t.name AS tenantName
       FROM users u
       JOIN memberships m ON m.user_id = u.id
       JOIN tenants t ON t.id = m.tenant_id
       WHERE u.id = ?`
    )
    .get(userId) as AuthContext | undefined;
  return row ?? null;
}

function publicSession(ctx: AuthContext) {
  return {
    user: { id: ctx.userId, email: ctx.email, name: ctx.name },
    tenant: { id: ctx.tenantId, name: ctx.tenantName },
    role: ctx.role,
  };
}

// ---------- Middleware ----------

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const token = readCookie(req, SESSION_COOKIE);
  const payload = token ? verify(token) : null;
  const ctx = payload ? contextForUser(payload.uid) : null;
  if (!ctx) {
    res.status(401).json({ error: 'Not signed in' });
    return;
  }
  req.auth = ctx;
  next();
}

export function requireRole(min: Role) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.auth || ROLE_RANK[req.auth.role] < ROLE_RANK[min]) {
      res.status(403).json({ error: `Requires ${min} role` });
      return;
    }
    next();
  };
}

// ---------- Routes ----------

export const authRouter = Router();

authRouter.post('/signup', (req, res, next) => {
  try {
    const { name, email, password, orgName, inviteCode } = req.body ?? {};
    if (!name || !email || !password) {
      throw new HttpError(400, 'Name, email and password are required');
    }
    if (String(password).length < 8) {
      throw new HttpError(400, 'Password must be at least 8 characters');
    }
    const normalizedEmail = String(email).toLowerCase().trim();
    if (db.prepare(`SELECT 1 FROM users WHERE email = ?`).get(normalizedEmail)) {
      throw new HttpError(409, 'An account with that email already exists');
    }

    let tenantId: string;
    let role: Role;
    if (inviteCode) {
      const invite = db
        .prepare(`SELECT tenant_id, role FROM invites WHERE code = ?`)
        .get(String(inviteCode).trim()) as
        | { tenant_id: string; role: Role }
        | undefined;
      if (!invite) throw new HttpError(400, 'Invalid invite code');
      tenantId = invite.tenant_id;
      role = invite.role;
    } else {
      if (!orgName) {
        throw new HttpError(400, 'Organization name is required (or join with an invite code)');
      }
      tenantId = crypto.randomUUID();
      role = 'admin';
      db.prepare(`INSERT INTO tenants (id, name, created_at) VALUES (?, ?, ?)`).run(
        tenantId,
        String(orgName).trim(),
        new Date().toISOString()
      );
    }

    const userId = crypto.randomUUID();
    db.prepare(
      `INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)`
    ).run(userId, normalizedEmail, String(name).trim(), hashPassword(String(password)), new Date().toISOString());
    db.prepare(
      `INSERT INTO memberships (user_id, tenant_id, role) VALUES (?, ?, ?)`
    ).run(userId, tenantId, role);

    setSession(res, userId);
    res.status(201).json(publicSession(contextForUser(userId)!));
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', (req, res, next) => {
  try {
    const { email, password } = req.body ?? {};
    const user = db
      .prepare(`SELECT id, password_hash FROM users WHERE email = ?`)
      .get(String(email ?? '').toLowerCase().trim()) as
      | { id: string; password_hash: string }
      | undefined;
    if (!user || !verifyPassword(String(password ?? ''), user.password_hash)) {
      throw new HttpError(401, 'Invalid email or password');
    }
    setSession(res, user.id);
    res.json(publicSession(contextForUser(user.id)!));
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', (_req, res) => {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`
  );
  res.status(204).end();
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json(publicSession(req.auth!));
});
