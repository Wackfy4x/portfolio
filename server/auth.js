/**
 * Authentification d'un administrateur unique.
 *
 * - Le mot de passe n'est jamais stocké en clair : ADMIN_PASSWORD_HASH contient
 *   une empreinte scrypt générée par `npm run hash-password`.
 * - La session est un jeton signé (HMAC-SHA256 avec SESSION_SECRET) stocké dans
 *   un cookie HttpOnly. Changer SESSION_SECRET déconnecte toutes les sessions.
 */
import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt);
const KEYLEN = 64;

let secret = null;
function getSecret() {
  if (secret) return secret;
  secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    secret = crypto.randomBytes(48).toString('hex');
    console.warn('[api] SESSION_SECRET absent ou trop court : un secret temporaire est utilisé (sessions perdues au redémarrage).');
  }
  return secret;
}

/** Format : scrypt:<sel base64url>:<empreinte base64url> (sans « $ », sûr dans un .env). */
export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, KEYLEN);
  return `scrypt:${salt.toString('base64url')}:${hash.toString('base64url')}`;
}

export async function verifyPassword(password) {
  const stored = process.env.ADMIN_PASSWORD_HASH;
  if (stored) {
    const [algo, salt, hash] = stored.trim().split(':');
    if (algo !== 'scrypt' || !salt || !hash) {
      console.error('[api] ADMIN_PASSWORD_HASH mal formé — regénérez-le avec `npm run hash-password`.');
      return false;
    }
    const expected = Buffer.from(hash, 'base64url');
    const actual = await scrypt(password, Buffer.from(salt, 'base64url'), expected.length);
    return crypto.timingSafeEqual(actual, expected);
  }
  // Mot de passe en clair : uniquement pratique en développement local.
  const plain = process.env.ADMIN_PASSWORD;
  if (!plain) return false;
  const a = crypto.createHash('sha256').update(password).digest();
  const b = crypto.createHash('sha256').update(plain).digest();
  return crypto.timingSafeEqual(a, b);
}

const sign = data => crypto.createHmac('sha256', getSecret()).update(data).digest('base64url');

export function createSession(ttlMs) {
  const payload = Buffer.from(JSON.stringify({ sub: 'admin', exp: Date.now() + ttlMs })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export function readSession(token) {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = sign(payload);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return data.exp > Date.now() ? data : null;
  } catch {
    return null;
  }
}
