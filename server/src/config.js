import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { parseEnv } from 'node:util';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const isProd = process.env.NODE_ENV === 'production';

/* En développement, server/.env fait foi : ses valeurs remplacent les variables
   déjà définies dans le système (ex. un ADMIN_PASSWORD resté dans Windows). */
const envFile = path.join(root, '.env');
if (!isProd && !process.env.TEST_DATABASE_URL && fs.existsSync(envFile)) {
  Object.assign(process.env, parseEnv(fs.readFileSync(envFile, 'utf8').replace(/^\uFEFF/, '')));
}

function jwtSecret() {
  const s = process.env.JWT_SECRET;
  if (s && s.length >= 32) return s;
  if (isProd) throw new Error('JWT_SECRET (32 caractères minimum) est obligatoire en production.');
  console.warn('[api] JWT_SECRET absent : secret temporaire (sessions perdues au redémarrage).');
  return crypto.randomBytes(48).toString('hex');
}

export const config = {
  isProd,
  port: Number(process.env.PORT || 3001),
  // DATABASE_URL, ou à défaut les variables PG* (PGHOST, PGUSER…) ; en Docker,
  // le mot de passe vient de POSTGRES_PASSWORD (même fichier admin.env que la base)
  db: process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL }
    : {
      host: process.env.PGHOST || 'localhost',
      port: Number(process.env.PGPORT || 5432),
      user: process.env.PGUSER || 'portfolio',
      database: process.env.PGDATABASE || 'portfolio',
      password: process.env.PGPASSWORD || process.env.POSTGRES_PASSWORD || 'portfolio',
    },
  jwtSecret: jwtSecret(),
  sessionHours: Number(process.env.SESSION_HOURS || 8),
  uploadsDir: path.resolve(process.env.UPLOADS_DIR || path.join(root, 'data', 'uploads')),
  seedFile: path.resolve(process.env.SEED_FILE || path.join(root, '..', 'src', 'data', 'portfolio.json')),
  maxUploadBytes: 8 * 1024 * 1024,
  // Compte créé au premier démarrage si aucun administrateur n'existe
  initialAdmin: {
    email: process.env.ADMIN_EMAIL || '',
    password: process.env.ADMIN_PASSWORD || '',
  },
  cookieSecure: process.env.COOKIE_SECURE, // 'true' | 'false' | undefined (auto)
};
