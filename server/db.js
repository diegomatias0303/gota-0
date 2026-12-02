/* ==========================================================================
   Gota-0 - Conexión a PostgreSQL e Inicialización / Migración Automática
   ========================================================================== */

'use strict';

const fs = require('fs');
const path = require('path');
const { Pool, types } = require('pg');

types.setTypeParser(1700, (val) => (val === null ? null : parseFloat(val)));
types.setTypeParser(1082, (val) => val);
types.setTypeParser(1114, (val) => (val ? String(val).replace(' ', 'T').slice(0, 16) : ''));

const connectionString = process.env.DATABASE_URL || '';

function shouldUseSsl(urlStr) {
  if (process.env.PGSSL === 'false') return false;
  if (process.env.PGSSL === 'true') return true;
  return Boolean(urlStr) && !/localhost|127\.0\.0\.1/i.test(urlStr);
}

const pool = new Pool(
  connectionString
    ? {
        connectionString,
        ssl: shouldUseSsl(connectionString) ? { rejectUnauthorized: false } : false,
        max: Number(process.env.PGPOOL_MAX || 10),
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 15000
      }
    : {
        host: process.env.PGHOST || 'localhost',
        port: Number(process.env.PGPORT || 5432),
        database: process.env.PGDATABASE || 'simcra_cbtis166',
        user: process.env.PGUSER || 'postgres',
        password: process.env.PGPASSWORD || '',
        ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : false,
        max: Number(process.env.PGPOOL_MAX || 10),
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 15000
      }
);

// Evitar caída del proceso Node.js si Render o la red cierran una conexión inactiva
pool.on('error', (err) => {
  console.error('[Gota-0 PG Pool Error]', err && err.message ? err.message : err);
});

async function query(text, params) {
  return pool.query(text, params);
}

/**
 * Ejecuta sql/01_schema_postgres.sql.
 * Si la BD está vacía o todavía tiene el demo antiguo de 3 cisternas sin los 8 tinacos,
 * actualiza automáticamente a la infraestructura real del CBTis 166:
 * 2 cisternas (50,000 L y 35,000 L) + 8 tinacos de 1,200 L (2 por edificio).
 */
async function initDatabase(seedFn) {
  const schemaPath = path.join(__dirname, '..', 'sql', '01_schema_postgres.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  await pool.query(schemaSql);

  const { rows: userRows } = await pool.query('SELECT COUNT(*)::int AS total FROM usuario');
  if (userRows[0].total === 0 && typeof seedFn === 'function') {
    await seedFn(pool);
    return;
  }

  // Migración automática si existe la versión anterior de 3 cisternas sin tinacos
  const { rows: tinacoRows } = await pool.query("SELECT COUNT(*)::int AS total FROM cisterna WHERE tipo = 'Tinaco'");
  const { rows: oldCisRows } = await pool.query("SELECT COUNT(*)::int AS total FROM cisterna WHERE nombre = 'Cisterna Talleres'");
  if (tinacoRows[0].total === 0 && oldCisRows[0].total > 0 && typeof seedFn === 'function') {
    console.log('[Gota-0] Actualizando BD demo anterior a 2 cisternas (50k/35k) + 8 tinacos (1,200 L)...');
    await seedFn(pool, { truncateFirst: true });
  }
}

module.exports = {
  pool,
  query,
  initDatabase
};
