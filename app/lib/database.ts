import {Pool, types} from 'pg';
import {postgresSql} from './sql';

// Millisecond timestamps and aggregate counts must retain the existing JSON shape.
types.setTypeParser(20, value => {
  const number = Number(value);
  if (!Number.isSafeInteger(number)) throw new Error('Database integer exceeds safe range');
  return number;
});
let pool: Pool | undefined;
export function databasePool() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  return pool ??= new Pool({connectionString: process.env.DATABASE_URL, max: 5, connectionTimeoutMillis: 15000});
}
class Statement {
  args: any[] = [];
  constructor(readonly sql: string) {}
  bind(...args: any[]) { this.args = args; return this; }
  async execute() { return databasePool().query(postgresSql(this.sql), this.args); }
  async first() { return (await this.execute()).rows[0] ?? null; }
  async all() { return {results: (await this.execute()).rows}; }
  async run() { return this.execute(); }
}
export const database = {
  prepare(sql: string) { return new Statement(sql); },
  async batch(statements: Statement[]) {
    const client = await databasePool().connect();
    try {
      await client.query('BEGIN');
      const results = [];
      for (const statement of statements) results.push(await client.query(postgresSql(statement.sql), statement.args));
      await client.query('COMMIT');
      return results;
    } catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  }
};
