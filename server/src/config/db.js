import pg from 'pg';
import { config } from './env.js';

const { Pool } = pg;

export function isLocalDatabaseUrl(connectionString) {
  return /@(localhost|127\.0\.0\.1|\[?::1\]?)[:/]/i.test(connectionString || '');
}

export function buildPgPoolOptions(connectionString) {
  const useSsl =
    process.env.DATABASE_SSL === 'true' ||
    /sslmode=/i.test(connectionString || '') ||
    (config.isProduction && !isLocalDatabaseUrl(connectionString));

  return {
    connectionString,
    ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  };
}

export const pool = new Pool(buildPgPoolOptions(config.databaseUrl));

export async function query(text, params) {
  return pool.query(text, params);
}
