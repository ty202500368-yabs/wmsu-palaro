import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import pg from 'pg';
import { config } from '../config/env.js';
import { buildPgPoolOptions, isLocalDatabaseUrl, pool } from '../config/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const SEED_FIRST_NAMES = [
  'Rafael', 'Camille', 'Gabriel', 'Bianca', 'Mateo', 'Clarisse',
  'Miguel', 'Andrea', 'Joshua', 'Patricia', 'Daniel', 'Katrina',
  'Lorenzo', 'Hannah', 'Nathan', 'Sophia', 'Adrian', 'Isabella',
];

const SEED_LAST_NAMES = ['Reyes', 'Santos', 'Mendoza', 'Bautista', 'Villanueva', 'Torres', 'Ramos', 'Garcia', 'Navarro'];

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

async function seedTestCollegeAdmins(client, passwordHash) {
  const { rows: allColleges } = await client.query('SELECT id, code FROM colleges ORDER BY id ASC');

  for (const college of allColleges) {
    const collegeCodeSlug = college.code.toLowerCase().replace(/[^a-z0-9]/g, '');
    const studentId = `${college.code.toUpperCase()}-ADMIN`;
    const fullName = `${college.code} Sports Coordinator`;
    const email = `${collegeCodeSlug}.admin@wmsu.edu.ph`;

    await client.query(
      `INSERT INTO users (student_id, full_name, email, password_hash, role, status, college_id)
       VALUES ($1, $2, $3, $4, 'college_admin', 'active', $5)
       ON CONFLICT DO NOTHING`,
      [studentId, fullName, email, passwordHash, college.id]
    );
  }
}

async function seedTestCollegeStudents(client, passwordHash) {
  const { rows: allColleges } = await client.query('SELECT id, code FROM colleges ORDER BY id ASC');

  for (let cIdx = 0; cIdx < allColleges.length; cIdx += 1) {
    const college = allColleges[cIdx];
    const collegeCodeSlug = college.code.toLowerCase().replace(/[^a-z0-9]/g, '');
    const collegeNum = String(cIdx + 1).padStart(2, '0');

    for (let sIdx = 0; sIdx < 3; sIdx += 1) {
      const studentId = `2024-1${collegeNum}0${sIdx + 1}`;
      const email = `${collegeCodeSlug}.student${sIdx + 1}@wmsu.edu.ph`;
      const firstName = SEED_FIRST_NAMES[(cIdx + sIdx * 3) % SEED_FIRST_NAMES.length];
      const lastName = SEED_LAST_NAMES[(cIdx * 3 + sIdx) % SEED_LAST_NAMES.length];
      const fullName = `${firstName} ${lastName}`;

      await client.query(
        `INSERT INTO users (student_id, full_name, email, password_hash, role, status, college_id, cor_verified)
         VALUES ($1, $2, $3, $4, 'student', 'active', $5, TRUE)
         ON CONFLICT DO NOTHING`,
        [studentId, fullName, email, passwordHash, college.id]
      );
    }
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

    const passwordHash = await bcrypt.hash('password123', 10);
    const collegeAdminPasswordHash = await bcrypt.hash('123456', 10);

    const { rows: existingUsers } = await client.query('SELECT id FROM users LIMIT 1');
    if (existingUsers.length === 0) {
      const { rows: colleges } = await client.query("SELECT id, code FROM colleges WHERE code IN ('CoE')");
      const coeId = colleges.find((c) => c.code === 'CoE')?.id ?? null;

      await client.query(
        `INSERT INTO users (student_id, full_name, email, password_hash, role, status, college_id)
         VALUES
           ('ADMIN-001', 'Palaro Super Admin', 'admin@wmsu.edu.ph', $1, 'super_admin', 'active', NULL),
           ('2024-00101', 'Juan Dela Cruz', 'student@wmsu.edu.ph', $1, 'student', 'active', $2)
         ON CONFLICT (email) DO NOTHING`,
        [passwordHash, coeId]
      );
    }

    await seedTestCollegeAdmins(client, collegeAdminPasswordHash);
    await seedTestCollegeStudents(client, passwordHash);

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
