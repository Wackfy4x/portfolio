/**
 * Lecture du contenu complet (forme attendue par le site public), et
 * import / export de ce contenu en un seul bloc JSON.
 */
import fs from 'node:fs/promises';
import { query, transaction } from './db/pool.js';
import {
  COLLECTIONS, SETTINGS, PROFILE_COLUMNS, profileSchema, itemSchema, fromRow, toColumns, slugify,
} from './collections.js';
import { config } from './config.js';

export function profileFromRow(row) {
  if (!row) return null;
  const out = {};
  for (const [key, col] of Object.entries(PROFILE_COLUMNS)) out[key] = row[col];
  out.avatar = '';
  return out;
}

async function listCollection(key, { onlyPublished }) {
  const c = COLLECTIONS[key];
  const where = onlyPublished ? 'WHERE published' : '';
  const { rows } = await query(`SELECT * FROM ${c.table} ${where} ORDER BY position, id`);
  return rows.map(r => fromRow(c, r));
}

/** Tout le contenu du site. `onlyPublished` masque les éléments en brouillon. */
export async function getContent({ onlyPublished = true } = {}) {
  const [{ rows: [profileRow] }, { rows: settingRows }] = await Promise.all([
    query('SELECT * FROM profile WHERE id = 1'),
    query('SELECT key, value FROM settings'),
  ]);
  const settings = Object.fromEntries(settingRows.map(r => [r.key, r.value]));
  const lists = await Promise.all(Object.keys(COLLECTIONS).map(k => listCollection(k, { onlyPublished })));
  const collections = Object.fromEntries(Object.keys(COLLECTIONS).map((k, i) => [k, lists[i]]));

  const strip = items => (onlyPublished ? items.map(({ published, position, updatedAt, ...rest }) => rest) : items);

  return {
    profile: profileFromRow(profileRow),
    hero: settings.hero || SETTINGS.hero.parse({}),
    about: settings.about || SETTINGS.about.parse({}),
    contact: settings.contact || SETTINGS.contact.parse({}),
    education: settings.education || SETTINGS.education.parse({}),
    footer: settings.footer || SETTINGS.footer.parse({}),
    ...Object.fromEntries(Object.entries(collections).map(([k, v]) => [k, strip(v)])),
  };
}

/* ── Import (remplace tout le contenu) ─────────────────────────────── */

function normalizeItem(key, raw, index, usedSlugs) {
  const c = COLLECTIONS[key];
  const known = Object.fromEntries(c.fields.map(f => [f.key, raw[f.key]]).filter(([, v]) => v !== undefined && v !== null));
  if (c.slugFrom) {
    let s = slugify(known.slug || raw[c.slugFrom] || `${key}-${index + 1}`);
    let unique = s, n = 2;
    while (usedSlugs.has(unique)) unique = `${s}-${n++}`;
    usedSlugs.add(unique);
    known.slug = unique;
  }
  known.position = index;
  return itemSchema(c).parse(known);
}

export async function importContent(content, { log = true } = {}) {
  const profile = profileSchema.parse(Object.fromEntries(
    Object.keys(PROFILE_COLUMNS).map(k => [k, content.profile?.[k]]).filter(([, v]) => v !== undefined && v !== null),
  ));
  // L'ancien chemin relatif de la photo embarquée n'a pas de sens côté serveur
  if (profile.photo.startsWith('..')) profile.photo = '';

  const settings = Object.fromEntries(Object.entries(SETTINGS).map(([k, schema]) => [k, schema.parse(content[k] || {})]));
  const items = Object.fromEntries(Object.keys(COLLECTIONS).map(key => {
    const used = new Set();
    return [key, (content[key] || []).map((raw, i) => normalizeItem(key, raw, i, used))];
  }));

  await transaction(async db => {
    const cols = Object.values(PROFILE_COLUMNS);
    const vals = Object.keys(PROFILE_COLUMNS).map(k => (k === 'social' ? JSON.stringify(profile[k]) : profile[k]));
    await db.query(
      `INSERT INTO profile (id, ${cols.join(', ')}) VALUES (1, ${cols.map((_, i) => `$${i + 1}`).join(', ')})
       ON CONFLICT (id) DO UPDATE SET ${cols.map(c => `${c} = EXCLUDED.${c}`).join(', ')}, updated_at = now()`,
      vals,
    );
    for (const [key, value] of Object.entries(settings)) {
      await db.query(
        `INSERT INTO settings (key, value) VALUES ($1, $2)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
        [key, JSON.stringify(value)],
      );
    }
    for (const [key, list] of Object.entries(items)) {
      const c = COLLECTIONS[key];
      await db.query(`DELETE FROM ${c.table}`);
      for (const item of list) {
        const { cols: ic, values } = toColumns(c, item);
        await db.query(
          `INSERT INTO ${c.table} (${ic.join(', ')}) VALUES (${ic.map((_, i) => `$${i + 1}`).join(', ')})`,
          values,
        );
      }
    }
    if (log) await db.query(`INSERT INTO activity_log (action, entity, label) VALUES ('import', 'content', 'Import complet du contenu')`);
  });
}

/** Premier démarrage : base vide → contenu initial depuis portfolio.json */
export async function seedIfEmpty() {
  const { rows } = await query('SELECT 1 FROM profile WHERE id = 1');
  if (rows.length) return false;
  const content = JSON.parse(await fs.readFile(config.seedFile, 'utf8'));
  await importContent(content, { log: false });
  console.log(`[db] Contenu initial importé depuis ${config.seedFile}`);
  return true;
}
