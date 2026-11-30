import fs from 'node:fs/promises';
import { config } from './config.js';
import { migrate } from './db/migrate.js';
import { seedIfEmpty } from './content.js';
import { ensureAdmin } from './auth.js';
import { createApp } from './app.js';
import { pool } from './db/pool.js';

async function waitForDatabase(retries = 30) {
  for (let i = 1; ; i++) {
    try { await pool.query('SELECT 1'); return; }
    catch (err) {
      if (i >= retries) throw err;
      console.log(`[db] Base indisponible (${err.code || err.message}), nouvel essai ${i}/${retries}…`);
      await new Promise(r => setTimeout(r, 2000));
    }
  }
}

await fs.mkdir(config.uploadsDir, { recursive: true });
await waitForDatabase();
await migrate();
await seedIfEmpty();
await ensureAdmin();

const server = createApp().listen(config.port, () => console.log(`[api] Écoute sur :${config.port}`));

for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => server.close(() => pool.end().then(() => process.exit(0))));
}
