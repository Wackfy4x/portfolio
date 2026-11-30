/**
 * Authentification de l'administrateur.
 * - mot de passe haché avec bcrypt (coût 12) dans la table admin_users ;
 * - session = JWT signé dans un cookie HttpOnly / SameSite=Strict ;
 * - `token_version` invalide toutes les sessions (changement de mot de passe,
 *   « déconnecter partout »).
 */
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from './config.js';
import { query } from './db/pool.js';

export const COOKIE = 'pf_session';

export const hashPassword = password => bcrypt.hash(password, 12);
export const checkPassword = (password, hash) => bcrypt.compare(password, hash);

export function passwordProblem(password) {
  if (typeof password !== 'string' || password.length < 10) return 'Le mot de passe doit contenir au moins 10 caractères.';
  if (password.length > 200) return 'Mot de passe trop long.';
  return null;
}

function isHttps(req) {
  if (config.cookieSecure === 'true') return true;
  if (config.cookieSecure === 'false') return false;
  return req.secure || String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
}

export function setSessionCookie(req, res, user) {
  const token = jwt.sign({ sub: user.id, v: user.token_version }, config.jwtSecret, { expiresIn: `${config.sessionHours}h` });
  res.cookie(COOKIE, token, {
    httpOnly: true, sameSite: 'strict', secure: isHttps(req), path: '/', maxAge: config.sessionHours * 3600 * 1000,
  });
}

export function clearSessionCookie(req, res) {
  res.clearCookie(COOKIE, { httpOnly: true, sameSite: 'strict', secure: isHttps(req), path: '/' });
}

/** Middleware : exige une session valide, expose req.user */
export async function requireAdmin(req, res, next) {
  try {
    const token = req.cookies?.[COOKIE];
    if (!token) return res.status(401).json({ error: 'Connexion requise' });
    let payload;
    try { payload = jwt.verify(token, config.jwtSecret); }
    catch { return res.status(401).json({ error: 'Session expirée, reconnectez-vous.' }); }
    const { rows: [user] } = await query('SELECT id, email, name, token_version, last_login_at FROM admin_users WHERE id = $1', [payload.sub]);
    if (!user || user.token_version !== payload.v) return res.status(401).json({ error: 'Session expirée, reconnectez-vous.' });
    req.user = user;
    next();
  } catch (err) { next(err); }
}

/**
 * Les requêtes qui modifient des données doivent porter l'en-tête
 * X-Requested-With envoyé par l'admin : un autre site ne peut pas l'ajouter
 * sans pré-vérification CORS, que l'API n'accepte jamais (anti-CSRF).
 */
export function requireAdminUi(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('x-requested-with') !== 'portfolio-admin') return res.status(403).json({ error: 'Requête refusée' });
  next();
}

/** Premier démarrage : crée le compte admin depuis ADMIN_EMAIL / ADMIN_PASSWORD */
export async function ensureAdmin() {
  const { email, password } = config.initialAdmin;
  const { rows } = await query('SELECT email FROM admin_users ORDER BY id');
  if (rows.length) {
    console.log(`[api] Compte administrateur : ${rows.map(r => r.email).join(', ')}`);
    if (email && !rows.some(r => r.email === email.trim().toLowerCase())) {
      console.warn(`[api] ADMIN_EMAIL (${email}) ne correspond à aucun compte existant : ADMIN_EMAIL/ADMIN_PASSWORD ne servent qu'à la première création.`);
      console.warn('[api]   Pour appliquer les valeurs du .env : npm run admin:password');
    }
    return;
  }
  if (!email || !password) {
    console.error('\n[api] ⚠ Aucun administrateur : définissez ADMIN_EMAIL et ADMIN_PASSWORD puis redémarrez l\'API.\n');
    return;
  }
  const problem = passwordProblem(password);
  if (problem) {
    console.error(`\n[api] ⚠ Compte administrateur NON créé : ADMIN_PASSWORD refusé (${problem}).\n[api]   Corrigez ADMIN_PASSWORD puis redémarrez l'API.\n`);
    return;
  }
  await query('INSERT INTO admin_users (email, name, password_hash) VALUES ($1, $2, $3)',
    [email.trim().toLowerCase(), 'Administrateur', await hashPassword(password)]);
  console.log(`[api] Compte administrateur créé : ${email}`);
}
