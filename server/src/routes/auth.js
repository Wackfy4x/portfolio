import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { ah, HttpError } from '../http.js';
import { query } from '../db/pool.js';
import {
  requireAdmin, requireAdminUi, setSessionCookie, clearSessionCookie, checkPassword, hashPassword, passwordProblem,
} from '../auth.js';

export const authRouter = Router();
authRouter.use(requireAdminUi);

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 8, skipSuccessfulRequests: true, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: 'Trop de tentatives. Réessayez dans 15 minutes.' },
});

const publicUser = u => ({ id: u.id, email: u.email, name: u.name, lastLoginAt: u.last_login_at });

// Hash factice : même durée de vérification que l'e-mail existe ou non
const DUMMY_HASH = '$2b$12$xdKQugpbO1mlajOwvNd4EuyYdlefLavqryWHDem/W4Ru3L5HkTSki';

authRouter.post('/login', loginLimiter, ah(async (req, res) => {
  const { email, password } = z.object({ email: z.string().trim().toLowerCase(), password: z.string() }).parse(req.body);
  const { rows: [user] } = await query('SELECT * FROM admin_users WHERE email = $1', [email]);
  const ok = await checkPassword(password, user?.password_hash || DUMMY_HASH);
  if (!user) {
    const { rows: [{ n }] } = await query('SELECT count(*)::int AS n FROM admin_users');
    if (n === 0) throw new HttpError(503, "Aucun compte administrateur n'existe encore : vérifiez ADMIN_EMAIL et ADMIN_PASSWORD (10 caractères minimum) puis redémarrez l'API.");
  }
  if (!user || !ok) throw new HttpError(401, 'E-mail ou mot de passe incorrect');
  const { rows: [updated] } = await query('UPDATE admin_users SET last_login_at = now() WHERE id = $1 RETURNING *', [user.id]);
  setSessionCookie(req, res, updated);
  res.json({ user: publicUser(updated) });
}));

authRouter.post('/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

authRouter.get('/me', requireAdmin, (req, res) => res.json({ user: publicUser(req.user) }));

authRouter.put('/account', requireAdmin, ah(async (req, res) => {
  const data = z.object({
    email: z.string().trim().toLowerCase().email('E-mail invalide'),
    name: z.string().trim().max(120).default(''),
  }).parse(req.body);
  const { rows: [user] } = await query(
    'UPDATE admin_users SET email = $1, name = $2, updated_at = now() WHERE id = $3 RETURNING *',
    [data.email, data.name, req.user.id],
  );
  res.json({ user: publicUser(user) });
}));

authRouter.put('/password', requireAdmin, ah(async (req, res) => {
  const { current, next } = z.object({ current: z.string(), next: z.string() }).parse(req.body);
  const { rows: [user] } = await query('SELECT * FROM admin_users WHERE id = $1', [req.user.id]);
  if (!(await checkPassword(current, user.password_hash))) throw new HttpError(400, 'Mot de passe actuel incorrect');
  const problem = passwordProblem(next);
  if (problem) throw new HttpError(400, problem);
  // token_version + 1 : toutes les autres sessions sont déconnectées
  const { rows: [updated] } = await query(
    `UPDATE admin_users SET password_hash = $1, token_version = token_version + 1, updated_at = now()
     WHERE id = $2 RETURNING *`,
    [await hashPassword(next), user.id],
  );
  setSessionCookie(req, res, updated);
  res.json({ ok: true });
}));

authRouter.post('/logout-everywhere', requireAdmin, ah(async (req, res) => {
  await query('UPDATE admin_users SET token_version = token_version + 1 WHERE id = $1', [req.user.id]);
  clearSessionCookie(req, res);
  res.json({ ok: true });
}));
