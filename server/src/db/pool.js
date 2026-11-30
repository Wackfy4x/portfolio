import pg from 'pg';
import { config } from '../config.js';

export const pool = new pg.Pool({ ...config.db, max: 10 });

pool.on('error', err => console.error('[db] Erreur inattendue', err.message));

export const query = (text, params) => pool.query(text, params);

/** Exécute fn(client) dans une transaction. */
export async function transaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
