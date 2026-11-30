import { Router } from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { z } from 'zod';
import { ah, HttpError, logActivity } from '../http.js';
import { query, transaction, pool } from '../db/pool.js';
import { config } from '../config.js';
import {
  COLLECTION_BY_PATH, SETTINGS, PROFILE_COLUMNS, profileSchema, itemSchema, fromRow, toColumns, slugify,
} from '../collections.js';
import { getContent, importContent, profileFromRow } from '../content.js';
import { requireAdmin, requireAdminUi } from '../auth.js';

export const adminRouter = Router();
adminRouter.use(requireAdminUi, requireAdmin);

const idParam = z.coerce.number().int().positive();

/* ── Tableau de bord ───────────────────────────────────────────────── */

adminRouter.get('/dashboard', ah(async (req, res) => {
  const counts = {};
  for (const [p, c] of Object.entries(COLLECTION_BY_PATH)) {
    const { rows: [r] } = await query(`SELECT count(*)::int AS total, count(*) FILTER (WHERE NOT published)::int AS drafts FROM ${c.table}`);
    counts[p] = r;
  }
  const [{ rows: [msg] }, { rows: recentMessages }, { rows: activity }, { rows: [profile] }, { rows: [media] }] = await Promise.all([
    query('SELECT count(*) FILTER (WHERE NOT read AND NOT archived)::int AS unread, count(*) FILTER (WHERE NOT archived)::int AS total FROM messages'),
    query('SELECT id, name, email, subject, read, created_at FROM messages WHERE NOT archived ORDER BY created_at DESC LIMIT 5'),
    query('SELECT * FROM activity_log ORDER BY created_at DESC LIMIT 12'),
    query('SELECT * FROM profile WHERE id = 1'),
    query('SELECT count(*)::int AS total, coalesce(sum(size), 0)::bigint AS bytes FROM media'),
  ]);
  res.json({
    counts, messages: msg, recentMessages, activity,
    profile: profileFromRow(profile),
    media: { total: media.total, bytes: Number(media.bytes) },
  });
}));

adminRouter.get('/activity', ah(async (req, res) => {
  const { rows } = await query('SELECT * FROM activity_log ORDER BY created_at DESC LIMIT 100');
  res.json(rows);
}));

/* ── Profil ─────────────────────────────────────────────────────────── */

adminRouter.get('/profile', ah(async (req, res) => {
  const { rows: [row] } = await query('SELECT * FROM profile WHERE id = 1');
  res.json(profileFromRow(row));
}));

adminRouter.put('/profile', ah(async (req, res) => {
  const { avatar, ...body } = req.body || {};
  const data = profileSchema.parse(body);
  const cols = Object.values(PROFILE_COLUMNS);
  const vals = Object.keys(PROFILE_COLUMNS).map(k => (k === 'social' ? JSON.stringify(data[k]) : data[k]));
  const row = await transaction(async db => {
    const { rows: [r] } = await db.query(
      `INSERT INTO profile (id, ${cols.join(', ')}) VALUES (1, ${cols.map((_, i) => `$${i + 1}`).join(', ')})
       ON CONFLICT (id) DO UPDATE SET ${cols.map(c => `${c} = EXCLUDED.${c}`).join(', ')}, updated_at = now()
       RETURNING *`, vals);
    await logActivity(db, 'update', 'profile', 1, 'Profil');
    return r;
  });
  res.json(profileFromRow(row));
}));

/* ── Blocs de texte (en-tête, à propos, contact…) ───────────────────── */

const SETTING_LABELS = { hero: 'En-tête', about: 'À propos', contact: 'Contact', education: 'Formations (intro)', footer: 'Pied de page' };

adminRouter.get('/settings/:key', ah(async (req, res) => {
  const schema = SETTINGS[req.params.key];
  if (!schema) throw new HttpError(404, 'Réglage inconnu');
  const { rows: [r] } = await query('SELECT value FROM settings WHERE key = $1', [req.params.key]);
  res.json(r?.value ?? schema.parse({}));
}));

adminRouter.put('/settings/:key', ah(async (req, res) => {
  const { key } = req.params;
  const schema = SETTINGS[key];
  if (!schema) throw new HttpError(404, 'Réglage inconnu');
  const value = schema.parse(req.body);
  await transaction(async db => {
    await db.query(`INSERT INTO settings (key, value) VALUES ($1, $2)
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`, [key, JSON.stringify(value)]);
    await logActivity(db, 'update', 'settings', null, SETTING_LABELS[key]);
  });
  res.json(value);
}));

/* ── Export / import du contenu complet ─────────────────────────────── */

adminRouter.get('/export', ah(async (req, res) => {
  const content = await getContent({ onlyPublished: false });
  res.set('Content-Disposition', `attachment; filename="portfolio-${new Date().toISOString().slice(0, 10)}.json"`);
  res.json(content);
}));

adminRouter.post('/import', ah(async (req, res) => {
  if (!req.body?.profile) throw new HttpError(400, 'Fichier invalide : section « profile » manquante.');
  await importContent(req.body);
  res.json({ ok: true });
}));

/* ── Médiathèque ────────────────────────────────────────────────────── */

const SIGNATURES = [
  { ext: 'png', mime: 'image/png', test: b => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { ext: 'jpg', mime: 'image/jpeg', test: b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: 'gif', mime: 'image/gif', test: b => b.subarray(0, 4).toString('latin1') === 'GIF8' },
  { ext: 'webp', mime: 'image/webp', test: b => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' },
  { ext: 'pdf', mime: 'application/pdf', test: b => b.subarray(0, 5).toString('latin1') === '%PDF-' },
];

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: config.maxUploadBytes, files: 10 } });
const mediaJson = m => ({ id: m.id, url: `/uploads/${m.filename}`, filename: m.filename, originalName: m.original_name, mime: m.mime, size: m.size, alt: m.alt, createdAt: m.created_at });

adminRouter.get('/media', ah(async (req, res) => {
  const { rows } = await query('SELECT * FROM media ORDER BY created_at DESC, id DESC');
  res.json(rows.map(mediaJson));
}));

adminRouter.post('/media', upload.array('files', 10), ah(async (req, res) => {
  if (!req.files?.length) throw new HttpError(400, 'Aucun fichier reçu');
  const saved = [];
  for (const file of req.files) {
    // Le type est déduit des premiers octets, jamais du nom ou du type annoncé
    const kind = SIGNATURES.find(s => s.test(file.buffer));
    if (!kind) throw new HttpError(415, `« ${file.originalname} » : format non pris en charge (PNG, JPEG, WebP, GIF ou PDF)`);
    const filename = `${Date.now().toString(36)}-${crypto.randomBytes(5).toString('hex')}.${kind.ext}`;
    await fs.writeFile(path.join(config.uploadsDir, filename), file.buffer);
    const { rows: [m] } = await query(
      'INSERT INTO media (filename, original_name, mime, size) VALUES ($1, $2, $3, $4) RETURNING *',
      [filename, Buffer.from(file.originalname, 'latin1').toString('utf8').slice(0, 200), kind.mime, file.size],
    );
    saved.push(mediaJson(m));
  }
  await logActivity(pool, 'create', 'media', null, `${saved.length} fichier(s) ajouté(s)`);
  res.status(201).json(saved);
}));

adminRouter.patch('/media/:id', ah(async (req, res) => {
  const { alt } = z.object({ alt: z.string().trim().max(300) }).parse(req.body);
  const { rows: [m] } = await query('UPDATE media SET alt = $1 WHERE id = $2 RETURNING *', [alt, idParam.parse(req.params.id)]);
  if (!m) throw new HttpError(404, 'Fichier introuvable');
  res.json(mediaJson(m));
}));

adminRouter.delete('/media/:id', ah(async (req, res) => {
  const { rows: [m] } = await query('DELETE FROM media WHERE id = $1 RETURNING *', [idParam.parse(req.params.id)]);
  if (!m) throw new HttpError(404, 'Fichier introuvable');
  await fs.unlink(path.join(config.uploadsDir, m.filename)).catch(() => {});
  await logActivity(pool, 'delete', 'media', m.id, m.original_name || m.filename);
  res.json({ ok: true });
}));

/* ── Messages reçus ─────────────────────────────────────────────────── */

const messageJson = m => ({ id: m.id, name: m.name, email: m.email, subject: m.subject, body: m.body, read: m.read, archived: m.archived, createdAt: m.created_at });

adminRouter.get('/messages', ah(async (req, res) => {
  const box = req.query.box === 'archived' ? 'archived' : 'inbox';
  const { rows } = await query(
    `SELECT * FROM messages WHERE archived = $1 ORDER BY created_at DESC LIMIT 500`, [box === 'archived'],
  );
  res.json(rows.map(messageJson));
}));

adminRouter.patch('/messages/:id', ah(async (req, res) => {
  const data = z.object({ read: z.boolean().optional(), archived: z.boolean().optional() }).strict().parse(req.body);
  const sets = Object.keys(data).map((k, i) => `${k} = $${i + 1}`);
  if (!sets.length) throw new HttpError(400, 'Rien à modifier');
  const { rows: [m] } = await query(
    `UPDATE messages SET ${sets.join(', ')} WHERE id = $${sets.length + 1} RETURNING *`,
    [...Object.values(data), idParam.parse(req.params.id)],
  );
  if (!m) throw new HttpError(404, 'Message introuvable');
  res.json(messageJson(m));
}));

adminRouter.delete('/messages/:id', ah(async (req, res) => {
  const { rowCount } = await query('DELETE FROM messages WHERE id = $1', [idParam.parse(req.params.id)]);
  if (!rowCount) throw new HttpError(404, 'Message introuvable');
  res.json({ ok: true });
}));

/* ── Collections génériques : /api/admin/projects, /experiences… ────── */

function collection(req) {
  const c = COLLECTION_BY_PATH[req.params.collection];
  if (!c) throw new HttpError(404, 'Collection inconnue');
  return c;
}

const labelOf = (c, item) => item?.[c.title] || `${c.label} #${item?.id}`;

/** Remplit le slug manquant et le rend unique */
async function withSlug(db, c, data, excludeId) {
  if (!c.slugFrom) return data;
  let base = slugify(data.slug || data[c.slugFrom]);
  let slug = base, n = 2;
  for (;;) {
    const { rows } = await db.query(`SELECT 1 FROM ${c.table} WHERE slug = $1 AND id <> $2`, [slug, excludeId || 0]);
    if (!rows.length) return { ...data, slug };
    slug = `${base}-${n++}`;
  }
}

adminRouter.get('/:collection', ah(async (req, res) => {
  const c = collection(req);
  const { rows } = await query(`SELECT * FROM ${c.table} ORDER BY position, id`);
  res.json(rows.map(r => fromRow(c, r)));
}));

adminRouter.get('/:collection/:id', ah(async (req, res) => {
  const c = collection(req);
  const { rows: [r] } = await query(`SELECT * FROM ${c.table} WHERE id = $1`, [idParam.parse(req.params.id)]);
  if (!r) throw new HttpError(404, `${c.label} introuvable`);
  res.json(fromRow(c, r));
}));

adminRouter.post('/:collection', ah(async (req, res) => {
  const c = collection(req);
  const body = { ...req.body };
  delete body.id; delete body.updatedAt;
  if (c.slugFrom && !body.slug) body.slug = slugify(body[c.slugFrom] || c.label);
  const parsed = itemSchema(c).parse(body);
  const item = await transaction(async db => {
    const data = await withSlug(db, c, parsed);
    if (data.position === undefined) {
      const { rows: [m] } = await db.query(`SELECT coalesce(max(position), -1) + 1 AS p FROM ${c.table}`);
      data.position = m.p;
    }
    const { cols, values } = toColumns(c, data);
    const { rows: [r] } = await db.query(
      `INSERT INTO ${c.table} (${cols.join(', ')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`, values);
    await logActivity(db, 'create', c.key, r.id, labelOf(c, fromRow(c, r)));
    return fromRow(c, r);
  });
  res.status(201).json(item);
}));

/** Réordonne : { ids: [3, 1, 2] } */
adminRouter.post('/:collection/reorder', ah(async (req, res) => {
  const c = collection(req);
  const { ids } = z.object({ ids: z.array(z.number().int().positive()).max(1000) }).parse(req.body);
  await transaction(async db => {
    for (const [i, id] of ids.entries()) await db.query(`UPDATE ${c.table} SET position = $1 WHERE id = $2`, [i, id]);
    await logActivity(db, 'reorder', c.key, null, `Ordre des ${c.label.toLowerCase()}s`);
  });
  res.json({ ok: true });
}));

adminRouter.post('/:collection/:id/duplicate', ah(async (req, res) => {
  const c = collection(req);
  const item = await transaction(async db => {
    const { rows: [src] } = await db.query(`SELECT * FROM ${c.table} WHERE id = $1`, [idParam.parse(req.params.id)]);
    if (!src) throw new HttpError(404, `${c.label} introuvable`);
    const copy = fromRow(c, src);
    delete copy.id; delete copy.updatedAt;
    copy[c.title] = `${copy[c.title]} (copie)`;
    copy.published = false;
    const { rows: [m] } = await db.query(`SELECT coalesce(max(position), -1) + 1 AS p FROM ${c.table}`);
    copy.position = m.p;
    const data = await withSlug(db, c, { ...copy, slug: c.slugFrom ? `${copy.slug}-copie` : undefined });
    const { cols, values } = toColumns(c, data);
    const { rows: [r] } = await db.query(
      `INSERT INTO ${c.table} (${cols.join(', ')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`, values);
    await logActivity(db, 'create', c.key, r.id, labelOf(c, fromRow(c, r)));
    return fromRow(c, r);
  });
  res.status(201).json(item);
}));

async function update(req, res) {
  const c = collection(req);
  const id = idParam.parse(req.params.id);
  const body = { ...req.body };
  delete body.id; delete body.updatedAt;
  if (body.slug === '') delete body.slug; // vide = adresse générée automatiquement
  const parsed = itemSchema(c, { partial: req.method === 'PATCH' }).parse(body);
  const item = await transaction(async db => {
    const { rows: [before] } = await db.query(`SELECT * FROM ${c.table} WHERE id = $1 FOR UPDATE`, [id]);
    if (!before) throw new HttpError(404, `${c.label} introuvable`);
    const data = parsed.slug !== undefined || (c.slugFrom && req.method === 'PUT') ? await withSlug(db, c, parsed, id) : parsed;
    const { cols, values } = toColumns(c, data);
    if (!cols.length) return fromRow(c, before);
    const { rows: [r] } = await db.query(
      `UPDATE ${c.table} SET ${cols.map((col, i) => `${col} = $${i + 1}`).join(', ')}, updated_at = now()
       WHERE id = $${cols.length + 1} RETURNING *`, [...values, id]);
    // Une expérience change d'adresse : les projets liés suivent
    if (c.key === 'experiences' && before.slug !== r.slug) {
      await db.query('UPDATE projects SET experience_slug = $1 WHERE experience_slug = $2', [r.slug, before.slug]);
    }
    await logActivity(db, 'update', c.key, id, labelOf(c, fromRow(c, r)));
    return fromRow(c, r);
  });
  res.json(item);
}
adminRouter.put('/:collection/:id', ah(update));
adminRouter.patch('/:collection/:id', ah(update));

adminRouter.delete('/:collection/:id', ah(async (req, res) => {
  const c = collection(req);
  await transaction(async db => {
    const { rows: [r] } = await db.query(`DELETE FROM ${c.table} WHERE id = $1 RETURNING *`, [idParam.parse(req.params.id)]);
    if (!r) throw new HttpError(404, `${c.label} introuvable`);
    if (c.key === 'experiences') await db.query(`UPDATE projects SET experience_slug = '' WHERE experience_slug = $1`, [r.slug]);
    await logActivity(db, 'delete', c.key, r.id, labelOf(c, fromRow(c, r)));
  });
  res.json({ ok: true });
}));
