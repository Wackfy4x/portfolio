/**
 * Réinitialise (ou crée) le compte administrateur.
 *   docker compose exec api npm run admin:password -- vous@exemple.fr
 * Le mot de passe est demandé au clavier ; toutes les sessions sont fermées.
 */
import readline from 'node:readline';
import { pool } from '../src/db/pool.js';
import { hashPassword, passwordProblem } from '../src/auth.js';

const email = (process.argv[2] || '').trim().toLowerCase();
if (!email.includes('@')) { console.error('Usage : npm run admin:password -- vous@exemple.fr'); process.exit(1); }

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
rl._writeToOutput = s => rl.output.write(s.includes('Nouveau mot de passe') ? s : '');
const password = await new Promise(r => rl.question('Nouveau mot de passe : ', r));
rl.close();
process.stdout.write('\n');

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
