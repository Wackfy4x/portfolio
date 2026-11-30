/**
 * API du portfolio — sans aucune dépendance (Node >= 20).
 *
 *   GET  /api/content   contenu public du site (JSON)
 *   PUT  /api/content   remplace le contenu                  (admin)
 *   POST /api/upload    enregistre une image / un PDF        (admin)
 *   GET  /api/session   indique si l'admin est connecté
 *   POST /api/login     { password } → cookie de session
 *   POST /api/logout
 *   GET  /uploads/*     fichiers envoyés depuis l'admin
 *
 * Le contenu est stocké dans DATA_DIR/content.json (un volume Docker), avec
 * un historique des dernières versions dans DATA_DIR/backups/. Au premier
 * démarrage, il est initialisé depuis src/data/portfolio.json.
 */
import http from 'node:http';
import fs from 'node:fs/promises';
import { createReadStream, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyPassword, createSession, readSession } from './auth.js';

const __dirname   = path.dirname(fileURLToPath(import.meta.url));
const PORT        = Number(process.env.PORT || 3001);
const DATA_DIR    = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const SEED_FILE   = path.resolve(process.env.SEED_FILE || path.join(__dirname, '..', 'src', 'data', 'portfolio.json'));
const CONTENT     = path.join(DATA_DIR, 'content.json');
const BACKUPS     = path.join(DATA_DIR, 'backups');
const UPLOADS     = path.join(DATA_DIR, 'uploads');
const MAX_BACKUPS = 30;
const MAX_UPLOAD  = 8 * 1024 * 1024;       // 8 Mo par fichier
const MAX_BODY    = 12 * 1024 * 1024;      // base64 ≈ +33 %
const COOKIE      = 'pf_admin';
const SESSION_TTL = 8 * 60 * 60 * 1000;    // 8 h

if (!process.env.ADMIN_PASSWORD_HASH && !process.env.ADMIN_PASSWORD) {
  console.warn('[api] Aucun ADMIN_PASSWORD_HASH défini : la connexion admin est désactivée.');
}

/* ── Stockage ─────────────────────────────────────────────────────────── */

async function init() {
  await fs.mkdir(BACKUPS, { recursive: true });
  await fs.mkdir(UPLOADS, { recursive: true });
  if (!existsSync(CONTENT)) {
    await fs.copyFile(SEED_FILE, CONTENT);
    console.log(`[api] Contenu initialisé depuis ${SEED_FILE}`);
  }
}

let writing = Promise.resolve();

/** Écrit le contenu de façon atomique et garde une copie de l'ancienne version. */
function saveContent(json) {
  writing = writing.then(async () => {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    await fs.copyFile(CONTENT, path.join(BACKUPS, `content-${stamp}.json`)).catch(() => {});
    const tmp = `${CONTENT}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(json, null, 2));
    await fs.rename(tmp, CONTENT);

    const old = (await fs.readdir(BACKUPS)).filter(f => f.endsWith('.json')).sort();
    await Promise.all(old.slice(0, -MAX_BACKUPS).map(f => fs.unlink(path.join(BACKUPS, f))));
  });
  return writing;
}

/* ── Fichiers envoyés : on reconnaît le type aux premiers octets, jamais au nom ── */

const SIGNATURES = [
  { ext: 'png',  mime: 'image/png',       test: b => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { ext: 'jpg',  mime: 'image/jpeg',      test: b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: 'gif',  mime: 'image/gif',       test: b => b.subarray(0, 4).toString('latin1') === 'GIF8' },
  { ext: 'webp', mime: 'image/webp',      test: b => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' },
  { ext: 'pdf',  mime: 'application/pdf', test: b => b.subarray(0, 5).toString('latin1') === '%PDF-' },
];
const MIME_BY_EXT = Object.fromEntries(SIGNATURES.map(s => [s.ext, s.mime]));

/* ── Limite des tentatives de connexion (par IP) ──────────────────────── */

const attempts = new Map();
const WINDOW = 15 * 60 * 1000;
const MAX_ATTEMPTS = 8;

function tooManyAttempts(ip) {
  const now = Date.now();
  const list = (attempts.get(ip) || []).filter(t => now - t < WINDOW);
  attempts.set(ip, list);
  return list.length >= MAX_ATTEMPTS;
}
const recordFailure = ip => attempts.get(ip)?.push(Date.now()) ?? attempts.set(ip, [Date.now()]);

/* ── Helpers HTTP ─────────────────────────────────────────────────────── */

function send(res, status, body, headers = {}) {
  const payload = body === undefined ? '' : JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...headers,
  });
  res.end(payload);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > MAX_BODY) { reject(Object.assign(new Error('Fichier trop volumineux'), { status: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); }
      catch { reject(Object.assign(new Error('JSON invalide'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}

function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

const clientIp = req => req.headers['x-real-ip'] || req.socket.remoteAddress || '?';

/** Le cookie n'est marqué Secure que si le site est réellement servi en HTTPS. */
function isHttps(req) {
  if (process.env.COOKIE_SECURE === 'true') return true;
  if (process.env.COOKIE_SECURE === 'false') return false;
  return String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
}

function sessionCookie(req, value, maxAgeSec) {
  return [
    `${COOKIE}=${value}`, 'Path=/', 'HttpOnly', 'SameSite=Strict', `Max-Age=${maxAgeSec}`,
    ...(isHttps(req) ? ['Secure'] : []),
  ].join('; ');
}

const isAdmin = req => readSession(parseCookies(req)[COOKIE]);

/**
 * Les requêtes qui modifient quelque chose doivent venir de l'admin lui-même :
 * cookie SameSite=Strict + en-tête personnalisé qu'un autre site ne peut pas
 * envoyer sans pré-vérification CORS (que l'on ne autorise jamais).
 */
const fromAdminUi = req => req.headers['x-requested-with'] === 'portfolio-admin';

/* ── Validation minimale du contenu ───────────────────────────────────── */

const REQUIRED = ['profile', 'projects', 'experiences', 'formations', 'certifications', 'skills'];

function validateContent(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return 'Le contenu doit être un objet JSON.';
  for (const key of REQUIRED) if (!(key in c)) return `Section manquante : ${key}`;
  if (!c.profile?.name) return 'Le nom du profil est obligatoire.';
  for (const key of ['projects', 'experiences', 'formations', 'certifications', 'skills']) {
    if (!Array.isArray(c[key])) return `La section ${key} doit être une liste.`;
  }
  return null;
}

/* ── Routes ───────────────────────────────────────────────────────────── */

async function handle(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const route = `${req.method} ${url.pathname}`;

  if (url.pathname.startsWith('/uploads/') && (req.method === 'GET' || req.method === 'HEAD')) {
    const name = path.basename(url.pathname);
    const ext = name.split('.').pop();
    const file = path.join(UPLOADS, name);
    if (!/^[a-z0-9-]+\.[a-z]+$/.test(name) || !MIME_BY_EXT[ext] || !existsSync(file)) return send(res, 404, { error: 'Introuvable' });
    res.writeHead(200, {
      'Content-Type': MIME_BY_EXT[ext],
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'",
    });
    if (req.method === 'HEAD') return res.end();
    return createReadStream(file).pipe(res);
  }

  switch (route) {
    case 'GET /api/health':
      return send(res, 200, { ok: true });

    case 'GET /api/content': {
      const raw = await fs.readFile(CONTENT, 'utf8');
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      });
      return res.end(raw);
    }

    case 'GET /api/session':
      return send(res, 200, { authenticated: Boolean(isAdmin(req)) });

    case 'POST /api/login': {
      if (!fromAdminUi(req)) return send(res, 403, { error: 'Requête refusée' });
      const ip = clientIp(req);
      if (tooManyAttempts(ip)) return send(res, 429, { error: 'Trop de tentatives. Réessayez dans 15 minutes.' });
      const { password } = await readJson(req);
      if (typeof password !== 'string' || !(await verifyPassword(password))) {
        recordFailure(ip);
        return send(res, 401, { error: 'Mot de passe incorrect' });
      }
      attempts.delete(ip);
      const token = createSession(SESSION_TTL);
      return send(res, 200, { authenticated: true }, { 'Set-Cookie': sessionCookie(req, token, SESSION_TTL / 1000) });
    }

    case 'POST /api/logout':
      return send(res, 200, { authenticated: false }, { 'Set-Cookie': sessionCookie(req, '', 0) });

    case 'PUT /api/content': {
      if (!isAdmin(req)) return send(res, 401, { error: 'Session expirée, reconnectez-vous.' });
      if (!fromAdminUi(req)) return send(res, 403, { error: 'Requête refusée' });
      const content = await readJson(req);
      const problem = validateContent(content);
      if (problem) return send(res, 400, { error: problem });
      await saveContent(content);
      return send(res, 200, { ok: true, savedAt: new Date().toISOString() });
    }

    case 'POST /api/upload': {
      if (!isAdmin(req)) return send(res, 401, { error: 'Session expirée, reconnectez-vous.' });
      if (!fromAdminUi(req)) return send(res, 403, { error: 'Requête refusée' });
      const { data } = await readJson(req);
      if (typeof data !== 'string') return send(res, 400, { error: 'Fichier manquant' });
      const buf = Buffer.from(data.replace(/^data:[^,]*,/, ''), 'base64');
      if (!buf.length) return send(res, 400, { error: 'Fichier vide' });
      if (buf.length > MAX_UPLOAD) return send(res, 413, { error: 'Fichier trop volumineux (8 Mo max)' });
      const kind = SIGNATURES.find(s => s.test(buf));
      if (!kind) return send(res, 415, { error: 'Format non pris en charge (PNG, JPEG, WebP, GIF ou PDF)' });
      const name = `${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}.${kind.ext}`;
      await fs.writeFile(path.join(UPLOADS, name), buf);
      return send(res, 201, { url: `/uploads/${name}` });
    }

    default:
      return send(res, 404, { error: 'Introuvable' });
  }
}

await init();

http.createServer((req, res) => {
  handle(req, res).catch(err => {
    if (!err.status) console.error('[api]', err);
    if (!res.headersSent) send(res, err.status || 500, { error: err.status ? err.message : 'Erreur serveur' });
  });
}).listen(PORT, () => console.log(`[api] Écoute sur :${PORT} — données dans ${DATA_DIR}`));
