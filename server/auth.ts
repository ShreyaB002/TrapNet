import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { db, writeAuditLog } from './db.ts';
import type { UserProfile, UserRole } from '../shared/types.ts';

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  return process.env.TRAPNET_SESSION_SECRET?.trim() || EPHEMERAL_FALLBACK_SECRET;
}

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(password: string, storedHash: string, salt: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(storedHash, 'hex');
  if (derived.length !== storedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, storedBuf);
}

interface TokenPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
  exp: number;
}

export function createSessionToken(user: UserProfile, rememberMe = false): string {
  const ttlMs = rememberMe ? 7 * 24 * 60 * 60 * 1000 : 12 * 60 * 60 * 1000;
  const payload: TokenPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string): UserProfile | null {
  if (!token || !token.includes('.')) {
    return null;
  }
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) {
    return null;
  }
  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    const row = db
      .prepare('SELECT id, email, name, role, created_at, last_login FROM users WHERE id = ?')
      .get(parsed.sub) as
      | {
          id: string;
          email: string;
          name: string;
          role: UserRole;
          created_at: string;
          last_login: string | null;
        }
      | undefined;
    if (!row) {
      return null;
    }
    return {
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      createdAt: row.created_at,
      lastLogin: row.last_login,
    };
  } catch {
    return null;
  }
}

export interface AuthenticatedRequest extends Request {
  user?: UserProfile;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in to access the SOC console.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const user = verifySessionToken(token);
  if (!user) {
    res.status(401).json({ error: 'Your session has expired or is invalid. Please sign in again.' });
    return;
  }
  req.user = user;
  next();
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.user.role !== 'Administrator') {
    res.status(403).json({
      error: 'Administrator privileges are required for this action. Security Analysts have read-only infrastructure access.',
    });
    return;
  }
  next();
}

// Sliding-window in-memory rate limiter for sensitive endpoints
const rateBuckets = new Map<string, number[]>();

export function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = `${req.ip || 'unknown'}:${req.baseUrl}${req.path}`;
    const now = Date.now();
    const recent = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (recent.length >= maxRequests) {
      res.status(429).json({
        error: 'Too many requests in a short window. Please wait a moment before trying again.',
      });
      return;
    }
    recent.push(now);
    rateBuckets.set(key, recent);
    next();
  };
}

export function bootstrapEnvAdminIfConfigured(): void {
  const envAdminPass = process.env.TRAPNET_ADMIN_PASSWORD?.trim();
  if (!envAdminPass) {
    return;
  }
  const existingAdmin = db
    .prepare("SELECT id, last_login FROM users WHERE email = 'admin@trapnet.local'")
    .get() as { id: string; last_login: string | null } | undefined;

  if (existingAdmin && existingAdmin.last_login) {
    return;
  }

  const { hash, salt } = hashPassword(envAdminPass);
  const now = new Date().toISOString();

  if (!existingAdmin) {
    db.prepare(`
      INSERT INTO users (id, email, name, role, password_hash, salt, created_at, last_login)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run('usr-admin-01', 'admin@trapnet.local', 'Lead SOC Administrator', 'Administrator', hash, salt, now, null);

    writeAuditLog({
      actorEmail: 'system',
      actorRole: 'System',
      action: 'BOOTSTRAP_ENV_ADMIN',
      target: 'admin@trapnet.local',
      details: 'Administrator credentials synchronized from environment secret.',
      ipAddress: '127.0.0.1',
    });
  } else {
    db.prepare('UPDATE users SET password_hash = ?, salt = ? WHERE id = ?').run(
      hash,
      salt,
      existingAdmin.id
    );
  }
}

export function hasAnyUsers(): boolean {
  const row = db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number };
  return row.cnt > 0;
}

export function hasAnyClaimedUser(): boolean {
  const row = db
    .prepare('SELECT COUNT(*) as cnt FROM users WHERE last_login IS NOT NULL')
    .get() as { cnt: number };
  return row.cnt > 0;
}
