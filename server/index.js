/* ==========================================================================
   SIMCRA - Servidor Express + API REST para PostgreSQL (Listo para Render)
   Sirve el Frontend (HTML/CSS/JS) y la API /api/* en un solo Web Service
   ========================================================================== */

'use strict';

require('dotenv').config();

const path = require('path');
const express = require('express');
const db = require('./db');
const { hashPasswordScrypt, verifyPassword, seedDatabase } = require('./seedDb');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = path.join(__dirname, '..');

app.use(express.json({ limit: '10mb' }));

// Inyectar automáticamente modo PostgreSQL API cuando la app es servida por Express/Render
app.get('/js/runtime-env.js', (req, res) => {
  res.type('application/javascript; charset=utf-8');
  res.send(
    'window.__SIMCRA_ENV__ = { DATA_SOURCE: "api", API_BASE_URL: "/api", DB_LABEL: "PostgreSQL Conectado" };\n'
  );
});

// Bloquear acceso web directo a archivos internos del servidor o .env
app.use((req, res, next) => {
  if (/^\/(server|\.env|package\.json|package-lock\.json|render\.yaml|node_modules)/i.test(req.path)) {
    return res.status(404).send('Not found');
  }
  next();
});

// Servir archivos estáticos del frontend (index.html, html/, css/, js/, assets/)
app.use(express.static(ROOT_DIR));

function asyncHandler(fn) {
  return (req, res) => {
    Promise.resolve(fn(req, res)).catch((err) => {
      console.error('[SIMCRA API Error]', err);
      const status = err.statusCode || (err.code === '23505' ? 409 : 500);
      const message =
        err.code === '23505'
          ? 'Ya existe un registro con ese dato único (correo o folio duplicado).'
          : err.message || 'Error interno en el servidor.';
      res.status(status).json({ error: message });
    });
  };
}

function normalizeTimestamp(val) {
  if (!val) return null;
  return String(val).replace('T', ' ');
}

// ---------------------------------------------------------------------------
// Healthcheck (útil para Render)
// ---------------------------------------------------------------------------
app.get('/api/health', asyncHandler(async (req, res) => {
  await db.query('SELECT 1');
  res.json({ ok: true, database: 'postgresql', timestamp: new Date().toISOString() });
}));

// ---------------------------------------------------------------------------
// Autenticación (RF-01)
// ---------------------------------------------------------------------------
app.post('/api/auth/login', asyncHandler(async (req, res) => {
  const correo = String(req.body.correo || '').trim().toLowerCase();
  const contrasena = String(req.body.contrasena || '');

  if (!correo || !contrasena) {
    return res.status(400).json({ error: 'Ingresa tu correo institucional y contraseña.' });
  }

  const { rows } = await db.query(
    'SELECT id_usuario, nombre, correo, contrasena, rol, estado FROM usuario WHERE LOWER(correo) = $1 LIMIT 1',
    [correo]
  );

  const user = rows[0];
  if (!user || !verifyPassword(contrasena, user.contrasena)) {
    return res.status(401).json({ error: 'Credenciales incorrectas. Verifica tu correo y contraseña.' });
  }
  if (user.estado !== 'Activo') {
    return res.status(403).json({ error: 'Esta cuenta se encuentra inactiva. Contacta al administrador.' });
  }

  await db.query(
    'INSERT INTO bitacora (usuario, rol, modulo, accion, detalle) VALUES ($1, $2, $3, $4, $5)',
    [user.nombre, user.rol, 'Sesión', 'LOGIN', 'Inicio de sesión exitoso (PostgreSQL).']
  );

  res.json({
    id_usuario: user.id_usuario,
    nombre: user.nombre,
    correo: user.correo,
    rol: user.rol
  });
}));

// ---------------------------------------------------------------------------
// Usuarios (RF-02, HU-01) — Nunca devuelve la columna contrasena
// ---------------------------------------------------------------------------
app.get('/api/usuarios', asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    'SELECT id_usuario, nombre, correo, rol, estado, creado_en FROM usuario ORDER BY id_usuario ASC'
  );
  res.json(rows);
}));

app.post('/api/usuarios', asyncHandler(async (req, res) => {
  const { nombre, correo, contrasena, rol, estado } = req.body;
  if (!nombre || !correo || !contrasena || !rol) {
    return res.status(400).json({ error: 'Nombre, correo, contraseña y rol son obligatorios.' });
  }
  const hashed = String(contrasena).startsWith('scrypt:') || String(contrasena).startsWith('sha256:')
    ? contrasena
    : hashPasswordScrypt(contrasena);

  const { rows } = await db.query(
    'INSERT INTO usuario (nombre, correo, contrasena, rol, estado) VALUES ($1, $2, $3, $4, $5) RETURNING id_usuario, nombre, correo, rol, estado, creado_en',
    [nombre.trim(), correo.trim().toLowerCase(), hashed, rol, estado || 'Activo']
  );
  res.status(201).json(rows[0]);
}));

app.put('/api/usuarios/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { nombre, correo, rol, estado } = req.body;
  const { rows } = await db.query(
    `UPDATE usuario
     SET nombre = COALESCE($1, nombre),
         correo = COALESCE($2, correo),
         rol    = COALESCE($3, rol),
         estado = COALESCE($4, estado)
     WHERE id_usuario = $5
     RETURNING id_usuario, nombre, correo, rol, estado, creado_en`,
    [nombre || null, correo ? correo.toLowerCase() : null, rol || null, estado || null, id]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Usuario no encontrado.' });
  res.json(rows[0]);
}));

// ---------------------------------------------------------------------------
// Cisternas (RF-03)
// ---------------------------------------------------------------------------
app.get('/api/cisternas', asyncHandler(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM cisterna ORDER BY id_cisterna ASC');
  res.json(rows);
}));

app.post('/api/cisternas', asyncHandler(async (req, res) => {
  const { nombre, tipo, edificio, ubicacion, capacidad, estado } = req.body;
  const { rows } = await db.query(
    'INSERT INTO cisterna (nombre, tipo, edificio, ubicacion, capacidad, estado) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
    [nombre, tipo || 'Cisterna', edificio || 'General', ubicacion, Number(capacidad), estado || 'Activa']
  );
  res.status(201).json(rows[0]);
}));

app.put('/api/cisternas/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { nombre, tipo, edificio, ubicacion, capacidad, estado } = req.body;
  const { rows } = await db.query(
    `UPDATE cisterna
     SET nombre    = COALESCE($1, nombre),
         tipo      = COALESCE($2, tipo),
         edificio  = COALESCE($3, edificio),
         ubicacion = COALESCE($4, ubicacion),
         capacidad = COALESCE($5, capacidad),
         estado    = COALESCE($6, estado)
     WHERE id_cisterna = $7
     RETURNING *`,
    [nombre || null, tipo || null, edificio || null, ubicacion || null, capacidad !== undefined ? Number(capacidad) : null, estado || null, id]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Depósito no encontrado.' });
  res.json(rows[0]);
}));

// ---------------------------------------------------------------------------
// Lecturas de nivel (RF-04, RF-12)
// ---------------------------------------------------------------------------
app.get('/api/lecturas', asyncHandler(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM lectura ORDER BY fecha DESC, id_lectura DESC');
  res.json(rows);
}));

app.post('/api/lecturas', asyncHandler(async (req, res) => {
  const { id_cisterna, fecha, nivel, usuario, observaciones, origen } = req.body;
  const { rows } = await db.query(
    'INSERT INTO lectura (id_cisterna, fecha, nivel, usuario, observaciones, origen) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
    [Number(id_cisterna), normalizeTimestamp(fecha) || new Date(), Number(nivel), usuario || 'Sistema', observaciones || '', origen || 'Manual']
  );
  res.status(201).json(rows[0]);
}));

// ---------------------------------------------------------------------------
// Consumos (RF-05, RF-06, RF-13)
// ---------------------------------------------------------------------------
app.get('/api/consumos', asyncHandler(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM consumo ORDER BY fecha DESC, id_consumo DESC');
  res.json(rows);
}));

app.post('/api/consumos', asyncHandler(async (req, res) => {
  const { fecha, id_cisterna, lectura_inicial, lectura_final, litros, periodo, observaciones, usuario } = req.body;
  const { rows } = await db.query(
    `INSERT INTO consumo (fecha, id_cisterna, lectura_inicial, lectura_final, litros, periodo, observaciones, usuario)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
    [
      fecha,
      id_cisterna ? Number(id_cisterna) : null,
      Number(lectura_inicial || 0),
      Number(lectura_final || 0),
      Number(litros),
      periodo || String(fecha).slice(0, 7),
      observaciones || '',
      usuario || ''
    ]
  );
  res.status(201).json(rows[0]);
}));

app.delete('/api/consumos/:id', asyncHandler(async (req, res) => {
  await db.query('DELETE FROM consumo WHERE id_consumo = $1', [Number(req.params.id)]);
  res.status(204).end();
}));

// ---------------------------------------------------------------------------
// Pipas (RF-07, RF-08, HU-13)
// ---------------------------------------------------------------------------
app.get('/api/pipas', asyncHandler(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM pipa ORDER BY fecha DESC, id_pipa DESC');
  res.json(rows);
}));

app.post('/api/pipas', asyncHandler(async (req, res) => {
  const { fecha, id_cisterna, litros, costo, proveedor, responsable, observaciones } = req.body;
  const { rows } = await db.query(
    `INSERT INTO pipa (fecha, id_cisterna, litros, costo, proveedor, responsable, observaciones)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [fecha, id_cisterna ? Number(id_cisterna) : null, Number(litros), Number(costo), proveedor, responsable, observaciones || '']
  );
  res.status(201).json(rows[0]);
}));

app.delete('/api/pipas/:id', asyncHandler(async (req, res) => {
  await db.query('DELETE FROM pipa WHERE id_pipa = $1', [Number(req.params.id)]);
  res.status(204).end();
}));

// ---------------------------------------------------------------------------
// Fugas (RF-09, RF-10, RF-11, CP-03)
// ---------------------------------------------------------------------------
app.get('/api/fugas', asyncHandler(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM fuga ORDER BY fecha_reporte DESC, id_fuga DESC');
  res.json(rows);
}));

app.post('/api/fugas', asyncHandler(async (req, res) => {
  const {
    folio, ubicacion, edificio, tipo, descripcion, fotografia,
    fecha_reporte, prioridad, estado, fecha_atencion, litros_desperdiciados_est, usuario_reporta
  } = req.body;
  const { rows } = await db.query(
    `INSERT INTO fuga (folio, ubicacion, edificio, tipo, descripcion, fotografia, fecha_reporte, prioridad, estado, fecha_atencion, litros_desperdiciados_est, usuario_reporta)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *`,
    [
      folio,
      ubicacion,
      edificio || 'General',
      tipo || 'General',
      descripcion,
      fotografia || '',
      normalizeTimestamp(fecha_reporte) || new Date(),
      prioridad,
      estado || 'Pendiente',
      normalizeTimestamp(fecha_atencion),
      Number(litros_desperdiciados_est || (prioridad === 'Alta' ? 900 : prioridad === 'Media' ? 400 : 150)),
      usuario_reporta || 'Comunidad'
    ]
  );
  res.status(201).json(rows[0]);
}));

app.put('/api/fugas/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { estado, prioridad, fecha_atencion } = req.body;
  const hasFechaAtencion = Object.prototype.hasOwnProperty.call(req.body, 'fecha_atencion');

  const { rows } = await db.query(
    `UPDATE fuga
     SET estado         = COALESCE($1, estado),
         prioridad      = COALESCE($2, prioridad),
         fecha_atencion = CASE WHEN $3::boolean THEN $4::timestamp ELSE fecha_atencion END
     WHERE id_fuga = $5
     RETURNING *`,
    [estado || null, prioridad || null, hasFechaAtencion, normalizeTimestamp(fecha_atencion), id]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Fuga no encontrada.' });
  res.json(rows[0]);
}));

// ---------------------------------------------------------------------------
// Mantenimiento (RF-19, HU-17)
// ---------------------------------------------------------------------------
app.get('/api/mantenimientos', asyncHandler(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM mantenimiento ORDER BY fecha DESC, id_mantenimiento DESC');
  res.json(rows);
}));

app.post('/api/mantenimientos', asyncHandler(async (req, res) => {
  const { id_fuga, fecha, actividad, responsable, observaciones, costo } = req.body;
  const { rows } = await db.query(
    `INSERT INTO mantenimiento (id_fuga, fecha, actividad, responsable, observaciones, costo)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [id_fuga ? Number(id_fuga) : null, fecha, actividad, responsable, observaciones || '', Number(costo || 0)]
  );
  res.status(201).json(rows[0]);
}));

app.delete('/api/mantenimientos/:id', asyncHandler(async (req, res) => {
  await db.query('DELETE FROM mantenimiento WHERE id_mantenimiento = $1', [Number(req.params.id)]);
  res.status(204).end();
}));

// ---------------------------------------------------------------------------
// Metas (RF-18, HU-20)
// ---------------------------------------------------------------------------
app.get('/api/metas', asyncHandler(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM meta ORDER BY periodo DESC, id_meta DESC');
  res.json(rows);
}));

app.post('/api/metas', asyncHandler(async (req, res) => {
  const { periodo, porcentaje_reduccion, consumo_base, consumo_objetivo, descripcion } = req.body;
  const { rows } = await db.query(
    `INSERT INTO meta (periodo, porcentaje_reduccion, consumo_base, consumo_objetivo, descripcion)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [periodo, Number(porcentaje_reduccion), Number(consumo_base || 0), Number(consumo_objetivo), descripcion || '']
  );
  res.status(201).json(rows[0]);
}));

app.delete('/api/metas/:id', asyncHandler(async (req, res) => {
  await db.query('DELETE FROM meta WHERE id_meta = $1', [Number(req.params.id)]);
  res.status(204).end();
}));

// ---------------------------------------------------------------------------
// Bitácora (RF-20)
// ---------------------------------------------------------------------------
app.get('/api/bitacora', asyncHandler(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM bitacora ORDER BY id_bitacora DESC LIMIT 200');
  res.json(rows);
}));

app.post('/api/bitacora', asyncHandler(async (req, res) => {
  const { fecha, usuario, rol, modulo, accion, detalle } = req.body;
  const { rows } = await db.query(
    'INSERT INTO bitacora (fecha, usuario, rol, modulo, accion, detalle) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
    [normalizeTimestamp(fecha) || new Date(), usuario || 'Sistema', rol || 'sistema', modulo || 'General', accion || 'EVENTO', detalle || '']
  );
  res.status(201).json(rows[0]);
}));

// ---------------------------------------------------------------------------
// Configuración del plantel
// ---------------------------------------------------------------------------
const NUMERIC_SETTINGS = new Set([
  'poblacion_alumnos',
  'alerta_nivel_critico',
  'alerta_nivel_preventivo',
  'alerta_consumo_porcentaje',
  'consumo_diario_esperado'
]);

app.get('/api/configuracion', asyncHandler(async (req, res) => {
  const { rows } = await db.query('SELECT clave, valor FROM configuracion');
  const out = {};
  for (const r of rows) {
    out[r.clave] = NUMERIC_SETTINGS.has(r.clave) ? Number(r.valor) : r.valor;
  }
  res.json(out);
}));

app.put('/api/configuracion', asyncHandler(async (req, res) => {
  const entries = Object.entries(req.body || {});
  for (const [clave, valor] of entries) {
    await db.query(
      'INSERT INTO configuracion (clave, valor) VALUES ($1, $2) ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor',
      [clave, String(valor)]
    );
  }
  const { rows } = await db.query('SELECT clave, valor FROM configuracion');
  const out = {};
  for (const r of rows) {
    out[r.clave] = NUMERIC_SETTINGS.has(r.clave) ? Number(r.valor) : r.valor;
  }
  res.json(out);
}));

// ---------------------------------------------------------------------------
// Respaldo JSON y Restablecimiento de Demo
// ---------------------------------------------------------------------------
app.get('/api/backup', asyncHandler(async (req, res) => {
  const [cfg, usuarios, cisternas, lecturas, consumos, pipas, fugas, mantenimientos, metas, bitacora] =
    await Promise.all([
      db.query('SELECT clave, valor FROM configuracion'),
      db.query('SELECT id_usuario, nombre, correo, rol, estado, creado_en FROM usuario ORDER BY id_usuario'),
      db.query('SELECT * FROM cisterna ORDER BY id_cisterna'),
      db.query('SELECT * FROM lectura ORDER BY id_lectura'),
      db.query('SELECT * FROM consumo ORDER BY id_consumo'),
      db.query('SELECT * FROM pipa ORDER BY id_pipa'),
      db.query('SELECT * FROM fuga ORDER BY id_fuga'),
      db.query('SELECT * FROM mantenimiento ORDER BY id_mantenimiento'),
      db.query('SELECT * FROM meta ORDER BY id_meta'),
      db.query('SELECT * FROM bitacora ORDER BY id_bitacora')
    ]);

  const settings = {};
  for (const r of cfg.rows) {
    settings[r.clave] = NUMERIC_SETTINGS.has(r.clave) ? Number(r.valor) : r.valor;
  }

  res.json({
    exported_at: new Date().toISOString(),
    source: 'postgresql',
    settings,
    usuarios: usuarios.rows,
    cisternas: cisternas.rows,
    lecturas: lecturas.rows,
    consumos: consumos.rows,
    pipas: pipas.rows,
    fugas: fugas.rows,
    mantenimientos: mantenimientos.rows,
    metas: metas.rows,
    bitacora: bitacora.rows
  });
}));

app.post('/api/reset-demo', asyncHandler(async (req, res) => {
  await db.query(
    'TRUNCATE TABLE mantenimiento, fuga, pipa, consumo, lectura, cisterna, meta, bitacora, usuario RESTART IDENTITY CASCADE'
  );
  await seedDatabase(db.pool);
  res.json({ ok: true, message: 'Base de datos PostgreSQL restablecida con los datos iniciales del CBTis 166.' });
}));

// ---------------------------------------------------------------------------
// Arranque del servidor
// ---------------------------------------------------------------------------
async function start() {
  try {
    await db.initDatabase(seedDatabase);
    console.log('[SIMCRA] Base de datos PostgreSQL verificada e inicializada.');
    app.listen(PORT, () => {
      console.log(`[SIMCRA] Servidor escuchando en http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('[SIMCRA] Error al conectar o inicializar PostgreSQL:', err.message);
    process.exit(1);
  }
}

if (require.main === module) {
  start();
}

module.exports = { app, start };
