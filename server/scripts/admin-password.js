/**
 * Réinitialise (ou crée) le compte administrateur.
 *   npm run admin:password                      (reprend ADMIN_EMAIL / ADMIN_PASSWORD de server/.env)
 *   docker compose exec api npm run admin:password -- vous@exemple.fr   (mot de passe demandé au clavier)
 * Toutes les sessions sont fermées.
 */
import readline from 'node:readline';
import { pool } from '../src/db/pool.js';
import { hashPassword, passwordProblem } from '../src/auth.js';

/* Sans argument : utilise ADMIN_EMAIL et ADMIN_PASSWORD de server/.env */
const email = (process.argv[2] || process.env.ADMIN_EMAIL || '').trim().toLowerCase();
if (!email.includes('@')) { console.error('Usage : npm run admin:password -- vous@exemple.fr  (ou définissez ADMIN_EMAIL dans server/.env)'); process.exit(1); }

let password = process.argv[2] ? '' : process.env.ADMIN_PASSWORD || '';
if (!password) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  rl._writeToOutput = s => rl.output.write(s.includes('Nouveau mot de passe') ? s : '');
  password = await new Promise(r => rl.question('Nouveau mot de passe : ', r));
  rl.close();
  process.stdout.write('\n');
}

const problem = passwordProblem(password);
if (problem) { console.error(problem); process.exit(1); }

const hash = await hashPassword(password);
const { rows } = await pool.query('SELECT id FROM admin_users ORDER BY id LIMIT 1');
if (rows.length) {
  await pool.query('UPDATE admin_users SET email = $1, password_hash = $2, token_version = token_version + 1, updated_at = now() WHERE id = $3', [email, hash, rows[0].id]);
} else {
  await pool.query('INSERT INTO admin_users (email, name, password_hash) VALUES ($1, $2, $3)', [email, 'Administrateur', hash]);
}
console.log(`Compte administrateur mis à jour : ${email}`);
await pool.end();
