/**
 * Génère la valeur de ADMIN_PASSWORD_HASH.
 *   npm run hash-password            (demande le mot de passe)
 *   npm run hash-password -- "secret" (déconseillé : reste dans l'historique du shell)
 */
import readline from 'node:readline';
import crypto from 'node:crypto';
import { hashPassword } from './auth.js';

async function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  // Masque la saisie
  rl._writeToOutput = s => rl.output.write(s.includes(question) ? s : '');
  const answer = await new Promise(r => rl.question(question, r));
  rl.close();
  process.stdout.write('\n');
  return answer;
}

const password = process.argv[2] || await ask('Mot de passe admin : ');
if (password.length < 10) {
  console.error('Choisissez un mot de passe d\'au moins 10 caractères.');
  process.exit(1);
}

console.log('\nAjoutez ces lignes au fichier admin.env du serveur :\n');
console.log(`ADMIN_PASSWORD_HASH=${await hashPassword(password)}`);
console.log(`SESSION_SECRET=${crypto.randomBytes(32).toString('hex')}`);
