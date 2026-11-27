/* ==========================================================================
   SIMCRA - Conexión a PostgreSQL e Inicialización de Esquema (server/db.js)
   Compatible con Render PostgreSQL, Neon, Supabase y PostgreSQL local
   ========================================================================== */

'use strict';

const fs = require('fs');
const path = require('path');
const { Pool, types } = require('pg');

// Mantener DATE como 'YYYY-MM-DD', TIMESTAMP como 'YYYY-MM-DDTHH:mm' y NUMERIC como número
types.setTypeParser(1700, (val) => (val === null ? null : parseFloat(val)));
types.setTypeParser(1082, (val) => val);
types.setTypeParser(1114, (val) => (val ? String(val).replace(' ', 'T').slice(0, 16) : ''));

const connectionString = process.env.DATABASE_URL || '';

function shouldUseSsl(urlStr) {
  if (process.env.PGSSL === 'false') return false;
  if (process.env.PGSSL === 'true') return true;
  // Render, Neon y Supabase requieren SSL; localhost suele ir sin SSL
  return Boolean(urlStr) && !/localhost|127\.0\.0\.1/i.test(urlStr);
}

const pool = new Pool(
  connectionString
    ? {
        connectionString,
        ssl: shouldUseSsl(connectionString) ? { rejectUnauthorized: false } : false
      }
    : {
        host: process.env.PGHOST || 'localhost',
        port: Number(process.env.PGPORT || 5432),
        database: process.env.PGDATABASE || 'simcra_cbtis166',
        user: process.env.PGUSER || 'postgres',
        password: process.env.PGPASSWORD || '',
        ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : false
      }
);

async function query(text, params) {
  return pool.query(text, params);
}

/**
 * Ejecuta sql/01_schema_postgres.sql y si la BD está vacía siembra los datos iniciales.
 */
async function initDatabase(seedFn) {
  const schemaPath = path.join(__dirname, '..', 'sql', '01_schema_postgres.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  await pool.query(schemaSql);

  const { rows } = await pool.query('SELECT COUNT(*)::int AS total FROM usuario');
  if (rows[0].total === 0 && typeof seedFn === 'function') {
    await seedFn(pool);
  }
}

module.exports = {
  pool,
  query,
  initDatabase
};
