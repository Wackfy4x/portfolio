/**
 * Tests de l'API contre une vraie base PostgreSQL.
 *   TEST_DATABASE_URL=postgres://…/portfolio_test npm test
 * La base de test est entièrement vidée : son nom doit contenir « test ».
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';

const url = process.env.TEST_DATABASE_URL;
if (!url || !/test/.test(new URL(url).pathname)) {
  throw new Error('TEST_DATABASE_URL doit pointer vers une base dont le nom contient « test ».');
}
process.env.DATABASE_URL = url;
process.env.JWT_SECRET = 'x'.repeat(40);
process.env.ADMIN_EMAIL = 'admin@test.fr';
process.env.ADMIN_PASSWORD = 'motdepasse-initial';
process.env.UPLOADS_DIR = await fs.mkdtemp(path.join(os.tmpdir(), 'pf-uploads-'));

const { default: request } = await import('supertest');
const { pool } = await import('../src/db/pool.js');
const { migrate } = await import('../src/db/migrate.js');
const { seedIfEmpty } = await import('../src/content.js');
const { ensureAdmin } = await import('../src/auth.js');
const { createApp } = await import('../src/app.js');

const app = createApp();
const H = { 'X-Requested-With': 'portfolio-admin' };
let cookie;

before(async () => {
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await migrate();
  await seedIfEmpty();
  await ensureAdmin();
});
after(() => pool.end());

const admin = (method, p) => request(app)[method](p).set(H).set('Cookie', cookie);

test('contenu public : même forme que portfolio.json', async () => {
  const res = await request(app).get('/api/content').expect(200);
  assert.equal(res.body.profile.name, 'Waffeu Mbe Wilfried Conrad');
  assert.equal(res.body.projects.length, 7);
  assert.equal(res.body.projects[0].slug, 'plateforme-e-commerce-agent-ia');
  assert.equal(res.body.projects[0].published, undefined, 'les champs internes ne sont pas exposés');
  assert.ok(Array.isArray(res.body.hero.stats));
});

test('connexion : refusée sans en-tête, mauvais mot de passe, puis acceptée', async () => {
  await request(app).post('/api/auth/login').send({ email: 'admin@test.fr', password: 'motdepasse-initial' }).expect(403);
  await request(app).post('/api/auth/login').set(H).send({ email: 'admin@test.fr', password: 'faux' }).expect(401);
  const res = await request(app).post('/api/auth/login').set(H).send({ email: 'ADMIN@test.fr', password: 'motdepasse-initial' }).expect(200);
  cookie = res.headers['set-cookie'][0].split(';')[0];
  assert.match(res.headers['set-cookie'][0], /HttpOnly/);
  const me = await admin('get', '/api/auth/me').expect(200);
  assert.equal(me.body.user.email, 'admin@test.fr');
});

test('admin protégé sans session', async () => {
  await request(app).get('/api/admin/projects').expect(401);
  await request(app).get('/api/admin/dashboard').set(H).set('Cookie', 'pf_session=abc').expect(401);
});

test('CRUD projet + brouillon masqué du site + slug unique', async () => {
  const created = await admin('post', '/api/admin/projects').send({ title: 'Mon Projet Été', tags: ['React', ''] }).expect(201);
  assert.equal(created.body.slug, 'mon-projet-ete');
  assert.deepEqual(created.body.tags, ['React']);
  const second = await admin('post', '/api/admin/projects').send({ title: 'Mon projet été' }).expect(201);
  assert.equal(second.body.slug, 'mon-projet-ete-2');

  await admin('patch', `/api/admin/projects/${created.body.id}`).send({ published: false }).expect(200);
  const pub = await request(app).get('/api/content');
  assert.ok(!pub.body.projects.some(p => p.id === created.body.id));
  assert.ok(pub.body.projects.some(p => p.id === second.body.id));

  const bad = await admin('put', `/api/admin/projects/${second.body.id}`).send({ title: 'x', slug: 'Pas Valide!' }).expect(400);
  assert.match(bad.body.error, /slug/);

  await admin('delete', `/api/admin/projects/${second.body.id}`).expect(200);
  await admin('get', `/api/admin/projects/${second.body.id}`).expect(404);
});

test("changer l'adresse d'une expérience met à jour les projets liés", async () => {
  const list = await admin('get', '/api/admin/experiences').expect(200);
  const laPoste = list.body.find(e => e.slug === 'la-poste');
  await admin('patch', `/api/admin/experiences/${laPoste.id}`).send({ slug: 'groupe-la-poste' }).expect(200);
  const projects = await admin('get', '/api/admin/projects');
  assert.ok(projects.body.some(p => p.experience === 'groupe-la-poste'));
});

test('réordonner une collection', async () => {
  const list = (await admin('get', '/api/admin/skills')).body;
  const ids = list.map(s => s.id).reverse();
  await admin('post', '/api/admin/skills/reorder').send({ ids }).expect(200);
  const after = (await admin('get', '/api/admin/skills')).body;
  assert.deepEqual(after.map(s => s.id), ids);
});

test('profil et réglages', async () => {
  const p = (await admin('get', '/api/admin/profile')).body;
  await admin('put', '/api/admin/profile').send({ ...p, available: false, seekingRole: 'CDI Data Engineer' }).expect(200);
  const pub = await request(app).get('/api/content');
  assert.equal(pub.body.profile.available, false);
  assert.equal(pub.body.profile.seekingRole, 'CDI Data Engineer');
  await admin('put', '/api/admin/profile').send({ ...p, email: 'pas-un-email' }).expect(400);
  await admin('put', '/api/admin/settings/hero').send({ greeting: 'Salut', roles: ['APIs'], stats: [] }).expect(200);
  await admin('put', '/api/admin/settings/inconnu').send({}).expect(404);
});

test('médiathèque : accepte une image, refuse un faux fichier', async () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const up = await admin('post', '/api/admin/media').attach('files', png, 'logo.png').expect(201);
  assert.match(up.body[0].url, /^\/uploads\/.+\.png$/);
  await request(app).get(up.body[0].url).expect(200).expect('Content-Type', 'image/png');
  await admin('post', '/api/admin/media').attach('files', Buffer.from('<svg onload=alert(1)>'), 'x.png').expect(415);
  await admin('delete', `/api/admin/media/${up.body[0].id}`).expect(200);
  await request(app).get(up.body[0].url).expect(404);
});

test('formulaire de contact → messagerie admin', async () => {
  await request(app).post('/api/contact').send({ name: 'Recruteur', email: 'rh@exemple.fr', message: 'Bonjour, votre profil nous intéresse.' }).expect(201);
  await request(app).post('/api/contact').send({ name: 'A', email: 'nope', message: 'court' }).expect(400);
  const dash = (await admin('get', '/api/admin/dashboard').expect(200)).body;
  assert.equal(dash.messages.unread, 1);
  const msgs = (await admin('get', '/api/admin/messages')).body;
  await admin('patch', `/api/admin/messages/${msgs[0].id}`).send({ read: true, archived: true }).expect(200);
  assert.equal((await admin('get', '/api/admin/messages')).body.length, 0);
});

test('export puis import restaure le contenu', async () => {
  const exported = (await admin('get', '/api/admin/export').expect(200)).body;
  await admin('post', '/api/admin/projects').send({ title: 'Temporaire' }).expect(201);
  await admin('post', '/api/admin/import').send(exported).expect(200);
  const projects = (await admin('get', '/api/admin/projects')).body;
  assert.equal(projects.length, exported.projects.length);
});

test('changer le mot de passe déconnecte les autres sessions', async () => {
  const other = (await request(app).post('/api/auth/login').set(H).send({ email: 'admin@test.fr', password: 'motdepasse-initial' })).headers['set-cookie'][0].split(';')[0];
  await admin('put', '/api/auth/password').send({ current: 'faux', next: 'nouveau-mot-de-passe' }).expect(400);
  const res = await admin('put', '/api/auth/password').send({ current: 'motdepasse-initial', next: 'nouveau-mot-de-passe' }).expect(200);
  cookie = res.headers['set-cookie'][0].split(';')[0];
  await request(app).get('/api/auth/me').set('Cookie', other).expect(401);
  await admin('get', '/api/auth/me').expect(200);
});
