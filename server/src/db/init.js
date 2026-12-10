import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import pg from 'pg';
import { config } from '../config/env.js';
import { buildPgPoolOptions, isLocalDatabaseUrl, pool } from '../config/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function ensureDatabaseExists() {
  if (!isLocalDatabaseUrl(config.databaseUrl)) {
    return;
  }

  const url = new URL(config.databaseUrl);
  const dbName = url.pathname.replace(/^\//, '');
  if (!dbName) return;

  url.pathname = '/postgres';
  const adminPool = new pg.Pool(buildPgPoolOptions(url.toString()));
  try {
    const { rows } = await adminPool.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (rows.length === 0) {
      await adminPool.query(`CREATE DATABASE "${dbName.replace(/"/g, '')}"`);
      console.log(`Created database "${dbName}".`);
    }
  } finally {
    await adminPool.end();
  }
}

async function initDatabase() {
  await ensureDatabaseExists();

  const schemaSql = await fs.readFile(path.join(__dirname, 'schema.sql'), 'utf8');
  const seedSql = await fs.readFile(path.join(__dirname, 'seed.sql'), 'utf8');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(schemaSql);
    await client.query(seedSql);

    const { rows: existingUsers } = await client.query('SELECT id FROM users LIMIT 1');
    if (existingUsers.length === 0) {
      const passwordHash = await bcrypt.hash('password123', 10);
      const { rows: colleges } = await client.query("SELECT id, code FROM colleges WHERE code IN ('CCS', 'CoE')");
      const ccsId = colleges.find((c) => c.code === 'CCS')?.id ?? null;
      const coeId = colleges.find((c) => c.code === 'CoE')?.id ?? null;

      await client.query(
        `INSERT INTO users (student_id, full_name, email, password_hash, role, status, college_id)
         VALUES
           ('ADMIN-001', 'Palaro Super Admin', 'admin@wmsu.edu.ph', $1, 'super_admin', 'active', NULL),
           ('CCS-ADMIN', 'CCS Sports Coordinator', 'ccs.admin@wmsu.edu.ph', $1, 'college_admin', 'active', $2),
           ('2024-00101', 'Juan Dela Cruz', 'student@wmsu.edu.ph', $1, 'student', 'active', $3)
         ON CONFLICT (email) DO NOTHING`,
        [passwordHash, ccsId, coeId]
      );
    }

    await client.query('COMMIT');
    console.log('WMSU Palaro database initialized and seeded successfully.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Database initialization failed:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

initDatabase();
