/**
 * Description des tables « liste » (projets, expériences…). Chaque champ fait
 * le lien entre la clé JSON exposée par l'API (camelCase, même forme que le
 * site public) et la colonne PostgreSQL. La validation est générée à partir
 * d'ici : ajouter un champ = une migration + une ligne dans ce fichier.
 */
import { z } from 'zod';

const text = (max = 500) => z.string().trim().max(max);
const longText = () => z.string().max(20000);
const list = () => z.array(z.string().trim().max(500)).max(100).transform(a => a.filter(Boolean));
const bool = () => z.boolean();
const int = (min, max) => z.coerce.number().int().min(min).max(max);
const slug = () => z.string().trim().toLowerCase().max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Adresse invalide : lettres minuscules, chiffres et tirets uniquement');
const url = () => z.string().trim().max(1000).refine(
  v => v === '' || v.startsWith('/') || /^https?:\/\//i.test(v) || v === '#',
  'Lien invalide : il doit commencer par https:// ou /',
);

const F = (key, col, schema, opts = {}) => ({ key, col: col || key, schema, ...opts });
const common = [
  F('published', 'published', bool(), { default: true }),
  F('position', 'position', int(0, 100000), { default: 0 }),
];

export const COLLECTIONS = {
  projects: {
    table: 'projects', label: 'Projet', title: 'title', slugFrom: 'title',
    fields: [
      F('slug', null, slug()),
      F('title', null, text(200), { required: true }),
      F('subtitle', null, text(300)),
      F('description', null, longText()),
      F('details', null, longText()),
      F('emoji', null, text(16)),
      F('image', null, url()),
      F('images', null, z.array(url()).max(30), { json: true, default: [] }),
      F('tags', null, list(), { json: true, default: [] }),
      F('links', null, z.object({ demo: url().default(''), github: url().default('') }), { json: true, default: { demo: '', github: '' } }),
      F('featured', null, bool(), { default: false }),
      F('period', null, text(120)),
      F('status', null, text(120)),
      F('context', null, text(200)),
      F('role', null, text(200)),
      F('team', null, text(200)),
      F('experience', 'experience_slug', z.union([slug(), z.literal('')])),
      F('features', null, list(), { json: true, default: [] }),
      F('challenges', null, list(), { json: true, default: [] }),
      F('results', null, list(), { json: true, default: [] }),
      ...common,
    ],
  },
  experiences: {
    table: 'experiences', label: 'Expérience', title: 'company', slugFrom: 'company',
    fields: [
      F('slug', null, slug()),
      F('title', null, text(200), { required: true }),
      F('company', null, text(200), { required: true }),
      F('period', null, text(120)),
      F('type', null, text(120)),
      F('location', null, text(200)),
      F('current', null, bool(), { default: false }),
      F('phases', null, list(), { json: true, default: [] }),
      F('description', null, longText()),
      F('missions', null, list(), { json: true, default: [] }),
      F('achievements', null, list(), { json: true, default: [] }),
      F('tags', null, list(), { json: true, default: [] }),
      F('companyInfo', 'company_info', z.object({
        logo: url().default(''), sector: text(200).default(''), size: text(120).default(''),
        location: text(200).default(''), founded: text(40).default(''), website: url().default(''),
        linkedin: url().default(''), description: longText().default(''),
      }), { json: true, default: {} }),
      ...common,
    ],
  },
  formations: {
    table: 'formations', label: 'Formation', title: 'degree',
    fields: [
      F('degree', null, text(300), { required: true }),
      F('school', null, text(200)),
      F('period', null, text(120)),
      F('location', null, text(200)),
      F('country', null, text(120)),
      F('description', null, longText()),
      F('tags', null, list(), { json: true, default: [] }),
      ...common,
    ],
  },
  certifications: {
    table: 'certifications', label: 'Certification', title: 'title',
    fields: [
      F('title', null, text(300), { required: true }),
      F('issuer', null, text(200)),
      F('date', 'date_label', text(120)),
      F('icon', null, text(16)),
      F('credentialId', 'credential_id', text(200)),
      F('link', null, url()),
      ...common,
    ],
  },
  hackathons: {
    table: 'hackathons', label: 'Hackathon', title: 'name',
    fields: [
      F('name', null, text(200), { required: true }),
      F('organizer', null, text(300)),
      F('date', 'date_label', text(120)),
      F('result', null, text(120)),
      F('description', null, longText()),
      F('tags', null, list(), { json: true, default: [] }),
      ...common,
    ],
  },
  skills: {
    table: 'skills', label: 'Compétence', title: 'name',
    fields: [
      F('name', null, text(120), { required: true }),
      F('icon', null, text(16)),
      F('category', null, text(120)),
      ...common,
    ],
  },
  softSkills: {
    table: 'soft_skills', label: 'Qualité', title: 'label', path: 'soft-skills',
    fields: [
      F('label', null, text(120), { required: true }),
      F('icon', null, text(16)),
      ...common,
    ],
  },
  languages: {
    table: 'languages', label: 'Langue', title: 'name',
    fields: [
      F('name', null, text(120), { required: true }),
      F('level', null, text(200)),
      F('percent', null, int(0, 100), { default: 0 }),
      ...common,
    ],
  },
};

/** Nom dans l'URL (/api/admin/soft-skills) → clé de collection */
export const COLLECTION_BY_PATH = Object.fromEntries(
  Object.entries(COLLECTIONS).map(([key, c]) => [c.path || key, { key, ...c }]),
);

/** Schéma zod d'un élément : complet (création) ou partiel (mise à jour). */
export function itemSchema(collection, { partial = false } = {}) {
  const shape = {};
  for (const f of collection.fields) {
    let s = f.schema;
    if (!f.required) s = s.optional();
    if (partial) s = s.optional();
    shape[f.key] = s;
  }
  return z.object(shape).strict();
}

/** Ligne SQL → objet JSON de l'API */
export function fromRow(collection, row) {
  const out = { id: row.id };
  for (const f of collection.fields) out[f.key] = row[f.col];
  if (row.updated_at) out.updatedAt = row.updated_at;
  return out;
}

/** Objet validé → colonnes / valeurs SQL (uniquement les clés présentes) */
export function toColumns(collection, data) {
  const cols = [];
  const values = [];
  for (const f of collection.fields) {
    if (data[f.key] === undefined) continue;
    cols.push(f.col);
    values.push(f.json ? JSON.stringify(data[f.key]) : data[f.key]);
  }
  return { cols, values };
}

export function slugify(text = '') {
  return String(text)
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120) || 'element';
}

/* ── Profil (ligne unique) ── */
export const profileSchema = z.object({
  name: text(200).min(1, 'Le nom est obligatoire'),
  title: text(200).default(''),
  bio: longText().default(''),
  email: z.union([z.string().trim().email('E-mail invalide'), z.literal('')]).default(''),
  phone: text(60).default(''),
  location: text(200).default(''),
  mobility: text(200).default(''),
  available: bool().default(true),
  seekingRole: text(300).default(''),
  statusLabel: text(120).default(''),
  photo: url().default(''),
  cvLink: url().default(''),
  social: z.object({
    github: url().optional(), gitlab: url().optional(), linkedin: url().optional(), twitter: url().optional(),
  }).default({}),
}).strict();

export const PROFILE_COLUMNS = {
  name: 'name', title: 'title', bio: 'bio', email: 'email', phone: 'phone', location: 'location',
  mobility: 'mobility', available: 'available', seekingRole: 'seeking_role', statusLabel: 'status_label',
  photo: 'photo', cvLink: 'cv_link', social: 'social',
};

/* ── Blocs de texte ── */
export const SETTINGS = {
  hero: z.object({
    greeting: text(200).default(''),
    roles: list().default([]),
    stats: z.array(z.object({ id: z.coerce.number().int().optional(), value: text(20), label: text(120) })).max(12).default([]),
  }).strict(),
  about: z.object({
    paragraphs: z.array(longText()).max(20).default([]),
    details: z.array(z.object({ label: text(120), value: text(300) })).max(30).default([]),
  }).strict(),
  contact: z.object({
    availability: longText().default(''),
    responseTime: text(120).default(''),
  }).strict(),
  education: z.object({ summary: text(500).default('') }).strict(),
  footer: z.object({ copyright: text(60).default(''), builtWith: text(120).default('') }).strict(),
};
