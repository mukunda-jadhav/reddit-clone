import {Pool} from 'pg';
import {readFile} from 'node:fs/promises';
if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL before running migrations');
const pool = new Pool({connectionString:process.env.DATABASE_URL,max:1});
const client = await pool.connect();
try {
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock(71392401)');
  await client.query('CREATE TABLE IF NOT EXISTS freespace_migrations (id text PRIMARY KEY, applied_at timestamptz DEFAULT now())');
  const id = '0001_postgres';
  if (!(await client.query('SELECT 1 FROM freespace_migrations WHERE id=$1',[id])).rowCount) {
    await client.query(await readFile(new URL('../migrations/0001_postgres.sql',import.meta.url),'utf8'));
    await client.query('INSERT INTO freespace_migrations(id) VALUES($1)',[id]);
  }
  await client.query('COMMIT');
  console.log('Database migrations complete');
} catch(error) {await client.query('ROLLBACK'); throw error;}
finally {client.release(); await pool.end();}
