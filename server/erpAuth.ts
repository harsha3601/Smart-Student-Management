import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import type { ErpRole, PublicUser } from './erpTypes.ts';
import { getUserById } from './erpStore.ts';

// Signing key reads from environment when provided, with an ephemeral CSPRNG fallback in memory.
const JWT_SECRET = process.env.ERP_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_SECONDS = 60 * 60 * 12; // 12 hours

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 ? '='.repeat(4 - (normalized.length % 4)) : '';
  return Buffer.from(normalized + pad, 'base64').toString('utf8');
}

export function signToken(payload: { sub: string; role: ErpRole }): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const body = base64UrlEncode(
    JSON.stringify({
      sub: payload.sub,
      role: payload.role,
      iat: now,
      exp: now + TOKEN_TTL_SECONDS,
    })
  );
  const data = `${header}.${body}`;
  const sig = base64UrlEncode(
    crypto.createHmac('sha256', JWT_SECRET).update(data).digest()
  );
  return `${data}.${sig}`;
}

export function verifyToken(token: string): { sub: string; role: ErpRole } | null {
  const segments = token.split('.');
  if (segments.length !== 3) return null;
  const [header, body, sig] = segments;
  const data = `${header}.${body}`;
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', JWT_SECRET).update(data).digest()
  );

  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(base64UrlDecode(body)) as {
      sub?: string;
      role?: ErpRole;
      exp?: number;
    };
    if (!parsed.sub || !parsed.role || !parsed.exp) return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return { sub: parsed.sub, role: parsed.role };
  } catch {
    return null;
  }
}

export interface AuthedRequest extends Request {
  authUser?: PublicUser;
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  const token = header.slice(7).trim();
  const decoded = verifyToken(token);
  if (!decoded) {
    return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
  }
  const user = getUserById(decoded.sub);
  if (!user || !user.active) {
    return res.status(401).json({ error: 'Account not found or inactive.' });
  }
  const { passwordHash: _omit, ...publicUser } = user;
  req.authUser = publicUser;
  next();
}

export function requireRole(...roles: ErpRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.authUser) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!roles.includes(req.authUser.role)) {
      return res.status(403).json({
        error: `Access denied. This action requires ${roles.join(' or ')} authorization.`,
      });
    }
    next();
  };
}

export function computeGrade(total: number): { grade: string; gradePoints: number } {
  if (total >= 90) return { grade: 'O', gradePoints: 10 };
  if (total >= 80) return { grade: 'A+', gradePoints: 9 };
  if (total >= 70) return { grade: 'A', gradePoints: 8 };
  if (total >= 60) return { grade: 'B+', gradePoints: 7 };
  if (total >= 55) return { grade: 'B', gradePoints: 6 };
  if (total >= 50) return { grade: 'C', gradePoints: 5 };
  if (total >= 40) return { grade: 'P', gradePoints: 4 };
  return { grade: 'F', gradePoints: 0 };
}
