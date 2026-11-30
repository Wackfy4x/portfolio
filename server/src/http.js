import { ZodError } from 'zod';

/** Express 4 n'attrape pas les erreurs des fonctions async : on les transmet. */
export const ah = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export class HttpError extends Error {
  constructor(status, message, details) { super(message); this.status = status; this.details = details; }
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    const fields = err.issues.map(i => ({ field: i.path.join('.'), message: i.message }));
    return res.status(400).json({ error: fields[0] ? `${fields[0].field ? `${fields[0].field} : ` : ''}${fields[0].message}` : 'Données invalides', fields });
  }
  if (err.code === '23505') return res.status(409).json({ error: 'Cette adresse (slug) est déjà utilisée par un autre élément.' });
  if (err.type === 'entity.too.large' || err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'Contenu trop volumineux (8 Mo max).' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON invalide' });
  if (err.status && err.status < 500) return res.status(err.status).json({ error: err.message, ...(err.details && { details: err.details }) });
  console.error('[api]', err);
  res.status(500).json({ error: 'Erreur serveur' });
}

export async function logActivity(db, action, entity, entityId, label) {
  await db.query('INSERT INTO activity_log (action, entity, entity_id, label) VALUES ($1, $2, $3, $4)',
    [action, entity, entityId ?? null, String(label || '').slice(0, 200)]);
}
