import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { db } from './db.js';

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

export const USER_ROLES = [
  'citizen',
  'farmer',
  'buyer',
  'waste_collector',
  'agricultural_collector',
  'recycling_business',
  'ngo',
  'healthcare_facility',
  'biomedical_collector',
  'treatment_facility',
  'admin',
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const BIOMEDICAL_ROLES: UserRole[] = [
  'healthcare_facility',
  'biomedical_collector',
  'treatment_facility',
  'admin',
];

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  name: string;
  verified: boolean;
  is_demo: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function signToken(userId: string, role: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      role,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyToken(token: string): { sub: string; role: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed.sub || !parsed.exp || Date.now() > parsed.exp) return null;
    return { sub: parsed.sub, role: parsed.role };
  } catch {
    return null;
  }
}

export function extractUserFromHeader(req: Request): AuthUser | undefined {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return undefined;
  const token = auth.slice(7).trim();
  const claims = verifyToken(token);
  if (!claims) return undefined;
  const row = db
    .prepare('SELECT id, email, role, name, verified, is_demo FROM users WHERE id = ?')
    .get(claims.sub) as
    | { id: string; email: string; role: UserRole; name: string; verified: number; is_demo: number }
    | undefined;
  if (!row) return undefined;
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    name: row.name,
    verified: Boolean(row.verified),
    is_demo: Boolean(row.is_demo),
  };
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  req.user = extractUserFromHeader(req);
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const user = extractUserFromHeader(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  req.user = user;
  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        error: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
      return;
    }
    next();
  };
}

const HAZARDOUS_BLOCKLIST = [
  'syringe',
  'needle',
  'scalpel',
  'blood bag',
  'infectious',
  'biomedical',
  'medical waste',
  'anatomical',
  'sharps',
  'catheter',
  'iv drip',
  'expired medicine',
  'radioactive',
  'asbestos',
  'mercury',
];

export function containsRestrictedHazardousMaterial(text: string): boolean {
  const lower = text.toLowerCase();
  return HAZARDOUS_BLOCKLIST.some((term) => lower.includes(term));
}

export function writeAuditLog(
  actorId: string | null,
  actorRole: string,
  action: string,
  entityType: string,
  entityId: string,
  details: string
): void {
  db.prepare(
    `INSERT INTO audit_logs (id, actor_id, actor_role, action, entity_type, entity_id, details, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(crypto.randomUUID(), actorId, actorRole, action, entityType, entityId, details, new Date().toISOString());
}

export function createNotification(
  userId: string,
  titleKey: string,
  message: string,
  linkModule = ''
): void {
  db.prepare(
    `INSERT INTO notifications (id, user_id, title_key, message, link_module, is_read, created_at)
     VALUES (?, ?, ?, ?, ?, 0, ?)`
  ).run(crypto.randomUUID(), userId, titleKey, message, linkModule, new Date().toISOString());
}
