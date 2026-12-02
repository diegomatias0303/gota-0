/* ==========================================================================
   Gota-0 (SIMCRA) - Servidor Express + API REST Segura para PostgreSQL
   Sirve Frontend (HTML/CSS/JS/Assets) + API /api/* con sesiones HttpOnly y RBAC
   ========================================================================== */

'use strict';

require('dotenv').config();

const crypto = require('crypto');
const path = require('path');
const express = require('express');
const db = require('./db');
const { hashPasswordScrypt, verifyPassword, seedDatabase } = require('./seedDb');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = path.join(__dirname, '..');
const IS_PROD = process.env.NODE_ENV === 'production';

// Render termina TLS en su proxy inverso
app.set('trust proxy', 1);

// ---------------------------------------------------------------------------
// Sesiones firmadas con cookie HttpOnly (HMAC-SHA256, sin dependencias extra)
// ---------------------------------------------------------------------------
const SESSION_COOKIE = 'gota0_session';
const SESSION_TTL_SEC = 60 * 60 * 12; // 12 horas
const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  crypto
    .createHash('sha256')
    .update('gota0_cbtis166_session_v1::' + (process.env.DATABASE_URL || 'local-dev-secret'))
    .digest('hex');

const ROLE_PERMISSIONS = {
  administrador: {
    manageUsers: true,
    manageCisterns: true,
    recordReadings: true,
    recordConsumption: true,
    managePipas: true,
    reportLeak: true,
    updateLeakStatus: true,
    manageMaintenance: true,
    manageGoals: true,
    exportReports: true,
    manageSettings: true
  },
  direccion: {
    reportLeak: true,
    manageGoals: true,
    exportReports: true
  },
  administracion: {
    managePipas: true,
    exportReports: true
  },
  mantenimiento: {
    manageCisterns: true,
    recordReadings: true,
    recordConsumption: true,
    reportLeak: true,
    updateLeakStatus: true,
    manageMaintenance: true
  },
  docente: {
    reportLeak: true
  },
  alumno: {
    reportLeak: true
  },
  ambiental: {
    reportLeak: true,
    manageGoals: true,
    exportReports: true
  }
};

const VALID_ROLES = new Set(Object.keys(ROLE_PERMISSIONS));
const VALID_USER_STATES = new Set(['Activo', 'Inactivo']);
const VALID_DEPOSIT_TYPES = new Set(['Cisterna', 'Tinaco']);
const VALID_DEPOSIT_STATES = new Set(['Activa', 'Mantenimiento', 'Inactiva']);
const VALID_PRIORITIES = new Set(['Alta', 'Media', 'Baja']);
const VALID_LEAK_STATES = new Set(['Pendiente', 'En proceso', 'Atendida']);
const VALID_DATA_IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/i;
const MAX_PHOTO_LENGTH = 3 * 1024 * 1024; // ~3 MB en base64

function base64UrlEncode(str) {
  return Buffer.from(str, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  return Buffer.from(padded, 'base64').toString('utf8');
}

function signSessionToken(user) {
  const payload = {
    id_usuario: user.id_usuario,
    rol: user.rol,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SEC
  };
  const body = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(body)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return body + '.' + sig;
}

function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(body)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(base64UrlDecode(body));
    if (!payload || !payload.id_usuario || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch (e) {
    return null;
  }
}

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  const pairs = String(cookieHeader).split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch (e) {
      out[key] = val;
    }
  }
  return out;
}

function setSessionCookie(res, req, user) {
  const token = signSessionToken(user);
  const isSecure = Boolean(req.secure || req.headers['x-forwarded-proto'] === 'https' || IS_PROD);
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_TTL_SEC}`
  ];
  if (isSecure) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(res, req) {
  const isSecure = Boolean(req.secure || req.headers['x-forwarded-proto'] === 'https' || IS_PROD);
  const parts = [
    `${SESSION_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0'
  ];
  if (isSecure) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

// ---------------------------------------------------------------------------
// Utilidades de fecha (hora oficial México Centro) y validación
// ---------------------------------------------------------------------------
function getMexicoNowTimestamp() {
  const dtf = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Mexico_City',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  });
  const map = {};
  for (const part of dtf.formatToParts(new Date())) {
    if (part.type !== 'literal') map[part.type] = part.value;
  }
  return `${map.year}-${map.month}-${map.day} ${map.hour}:${map.minute}:${map.second}`;
}

function getMexicoYear() {
  return Number(getMexicoNowTimestamp().slice(0, 4));
}

function normalizeTimestamp(val) {
  if (!val) return null;
  const s = String(val).trim().replace('T', ' ');
  return s || null;
}

function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function parseIdParam(raw, label) {
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) {
    throw createHttpError(400, `Identificador de ${label || 'registro'} inválido.`);
  }
  return n;
}

function parsePositiveInt(raw, label) {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n) || n <= 0) {
    throw createHttpError(400, `${label} debe ser un número mayor a 0.`);
  }
  return n;
}

function parseNonNegNumber(raw, label) {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) {
    throw createHttpError(400, `${label} debe ser un número válido mayor o igual a 0.`);
  }
  return n;
}

function validatePhotoDataUrl(photo) {
  if (!photo) return '';
  const str = String(photo).trim();
  if (!str) return '';
  if (str.length > MAX_PHOTO_LENGTH) {
    throw createHttpError(400, 'La fotografía excede el tamaño máximo permitido.');
  }
  if (!VALID_DATA_IMAGE_RE.test(str)) {
    throw createHttpError(400, 'Formato de fotografía inválido. Solo se permiten imágenes JPG, PNG, WebP o GIF.');
  }
  return str;
}

// ---------------------------------------------------------------------------
// Cabeceras de seguridad y archivos estáticos (Lista blanca estricta)
// ---------------------------------------------------------------------------
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});

app.use(express.json({ limit: '5mb' }));

// Inyectar modo PostgreSQL API cuando la app es servida por Express/Render
app.get('/js/runtime-env.js', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.type('application/javascript; charset=utf-8');
  res.send(
    'window.__SIMCRA_ENV__ = { DATA_SOURCE: "api", API_BASE_URL: "/api", DB_LABEL: "PostgreSQL Conectado" };\n'
  );
});

// No cachear respuestas de la API
app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

// Servir ÚNICAMENTE las carpetas públicas del frontend (bloquea server/, sql/, README.md, .env, .git, etc.)
app.get(['/', '/index.html'], (req, res) => {
  res.sendFile(path.join(ROOT_DIR, 'index.html'));
});
app.use('/html', express.static(path.join(ROOT_DIR, 'html')));
app.use('/css', express.static(path.join(ROOT_DIR, 'css')));
app.use('/js', express.static(path.join(ROOT_DIR, 'js')));
app.use('/assets', express.static(path.join(ROOT_DIR, 'assets')));

// ---------------------------------------------------------------------------
// Middlewares de manejo de errores, autenticación y permisos
// ---------------------------------------------------------------------------
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch((err) => {
      console.error('[Gota-0 API Error]', err && err.code ? `${err.code}: ${err.message}` : err);
      if (err.statusCode) {
        return res.status(err.statusCode).json({ error: err.message });
      }
      if (err.code === '23505') {
        return res.status(409).json({ error: 'Ya existe un registro con ese dato único (correo o folio duplicado).' });
      }
      if (err.code === '22P02' || err.code === '22007' || err.code === '22008') {
        return res.status(400).json({ error: 'Formato de dato o fecha inválido.' });
      }
      if (err.code === '23502') {
        return res.status(400).json({ error: 'Faltan campos obligatorios en la solicitud.' });
      }
      if (err.code === '23503') {
        return res.status(400).json({ error: 'Referencia inválida: el depósito o fuga seleccionado no existe.' });
      }
      if (err.code === '23514') {
        return res.status(400).json({ error: 'Uno de los valores enviados está fuera del rango permitido.' });
      }
      return res.status(500).json({
        error: IS_PROD ? 'Error interno en el servidor. Intenta de nuevo.' : (err.message || 'Error interno.')
      });
    });
  };
}

const requireAuth = asyncHandler(async (req, res, next) => {
  const cookies = parseCookies(req.headers.cookie);
  const payload = verifySessionToken(cookies[SESSION_COOKIE]);
  if (!payload) {
    return res.status(401).json({ error: 'Tu sesión expiró o no has iniciado sesión.' });
  }

  const { rows } = await db.query(
    'SELECT id_usuario, nombre, correo, rol, estado FROM usuario WHERE id_usuario = $1 LIMIT 1',
    [payload.id_usuario]
  );
  const user = rows[0];
  if (!user || user.estado !== 'Activo') {
    clearSessionCookie(res, req);
    return res.status(401).json({ error: 'Cuenta inactiva o inexistente. Inicia sesión nuevamente.' });
  }

  req.user = user;
  next();
});

function requirePermission(perm) {
  return (req, res, next) => {
    const perms = req.user && ROLE_PERMISSIONS[req.user.rol];
    if (!perms || !perms[perm]) {
      return res.status(403).json({ error: 'No tienes permisos suficientes para realizar esta acción.' });
    }
    next();
  };
}

const NUMERIC_SETTINGS = new Set([
  'poblacion_alumnos',
  'alerta_nivel_critico',
  'alerta_nivel_preventivo',
  'alerta_consumo_porcentaje',
  'consumo_diario_esperado'
]);

function mapSettingsRows(rows) {
  const out = {};
  for (const r of rows) {
    out[r.clave] = NUMERIC_SETTINGS.has(r.clave) ? Number(r.valor) : r.valor;
  }
  return out;
}

const FUGA_LIST_SQL = `
  SELECT id_fuga, folio, ubicacion, edificio, tipo, descripcion,
         CASE WHEN fotografia IS NOT NULL AND fotografia <> ''
              THEN '/api/fugas/' || id_fuga || '/foto'
              ELSE '' END AS fotografia,
         (fotografia IS NOT NULL AND fotografia <> '') AS tiene_foto,
         fecha_reporte, prioridad, estado, fecha_atencion,
         litros_desperdiciados_est, usuario_reporta
  FROM fuga
  ORDER BY fecha_reporte DESC, id_fuga DESC
`;

// ---------------------------------------------------------------------------
// Healthcheck público (Render)
// ---------------------------------------------------------------------------
app.get('/api/health', asyncHandler(async (req, res) => {
  await db.query('SELECT 1');
  res.json({ ok: true, database: 'postgresql', timestamp: getMexicoNowTimestamp() });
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
    'INSERT INTO bitacora (fecha, usuario, rol, modulo, accion, detalle) VALUES ($1, $2, $3, $4, $5, $6)',
    [getMexicoNowTimestamp(), user.nombre, user.rol, 'Sesión', 'LOGIN', 'Inicio de sesión exitoso (PostgreSQL).']
  );

  setSessionCookie(res, req, user);

  res.json({
    id_usuario: user.id_usuario,
    nombre: user.nombre,
    correo: user.correo,
    rol: user.rol
  });
}));

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({
    id_usuario: req.user.id_usuario,
    nombre: req.user.nombre,
    correo: req.user.correo,
    rol: req.user.rol
  });
});

app.post('/api/auth/logout', asyncHandler(async (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  const payload = verifySessionToken(cookies[SESSION_COOKIE]);
  if (payload) {
    const { rows } = await db.query(
      'SELECT nombre, rol FROM usuario WHERE id_usuario = $1 LIMIT 1',
      [payload.id_usuario]
    );
    if (rows[0]) {
      await db.query(
        'INSERT INTO bitacora (fecha, usuario, rol, modulo, accion, detalle) VALUES ($1, $2, $3, $4, $5, $6)',
        [getMexicoNowTimestamp(), rows[0].nombre, rows[0].rol, 'Sesión', 'LOGOUT', 'Cierre de sesión de usuario.']
      );
    }
  }
  clearSessionCookie(res, req);
  res.json({ ok: true });
}));

// ---------------------------------------------------------------------------
// Snapshot único consolidado (1 petición HTTP en lugar de 10-20)
// ---------------------------------------------------------------------------
app.get('/api/snapshot', requireAuth, asyncHandler(async (req, res) => {
  const isAdmin = req.user.rol === 'administrador';

  const queries = [
    db.query('SELECT clave, valor FROM configuracion'),
    db.query('SELECT * FROM cisterna ORDER BY id_cisterna ASC'),
    db.query('SELECT * FROM lectura ORDER BY fecha DESC, id_lectura DESC'),
    db.query('SELECT * FROM consumo ORDER BY fecha DESC, id_consumo DESC'),
    db.query('SELECT * FROM pipa ORDER BY fecha DESC, id_pipa DESC'),
    db.query(FUGA_LIST_SQL),
    db.query('SELECT * FROM mantenimiento ORDER BY fecha DESC, id_mantenimiento DESC'),
    db.query('SELECT * FROM meta ORDER BY periodo DESC, id_meta DESC')
  ];

  if (isAdmin) {
    queries.push(
      db.query('SELECT id_usuario, nombre, correo, rol, estado, creado_en FROM usuario ORDER BY id_usuario ASC'),
      db.query('SELECT * FROM bitacora ORDER BY id_bitacora DESC LIMIT 200')
    );
  }

  const results = await Promise.all(queries);

  res.json({
    settings: mapSettingsRows(results[0].rows),
    cisternas: results[1].rows,
    lecturas: results[2].rows,
    consumos: results[3].rows,
    pipas: results[4].rows,
    fugas: results[5].rows,
    mantenimientos: results[6].rows,
    metas: results[7].rows,
    usuarios: isAdmin ? results[8].rows : [],
    bitacora: isAdmin ? results[9].rows : []
  });
}));

// ---------------------------------------------------------------------------
// Usuarios (RF-02, HU-01) — Solo Administrador, nunca expone contraseñas
// ---------------------------------------------------------------------------
app.get('/api/usuarios', requireAuth, requirePermission('manageUsers'), asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    'SELECT id_usuario, nombre, correo, rol, estado, creado_en FROM usuario ORDER BY id_usuario ASC'
  );
  res.json(rows);
}));

app.post('/api/usuarios', requireAuth, requirePermission('manageUsers'), asyncHandler(async (req, res) => {
  const nombre = String(req.body.nombre || '').trim();
  const correo = String(req.body.correo || '').trim().toLowerCase();
  const contrasena = String(req.body.contrasena || '');
  const rol = String(req.body.rol || '').trim();
  const estado = String(req.body.estado || 'Activo').trim();

  if (!nombre || !correo || !contrasena || !rol) {
    throw createHttpError(400, 'Nombre, correo, contraseña y rol son obligatorios.');
  }
  if (contrasena.length < 6) {
    throw createHttpError(400, 'La contraseña debe tener al menos 6 caracteres.');
  }
  if (!VALID_ROLES.has(rol)) {
    throw createHttpError(400, 'Rol de usuario inválido.');
  }
  if (!VALID_USER_STATES.has(estado)) {
    throw createHttpError(400, 'Estado de usuario inválido.');
  }

  const hashed = hashPasswordScrypt(contrasena);

  const { rows } = await db.query(
    'INSERT INTO usuario (nombre, correo, contrasena, rol, estado) VALUES ($1, $2, $3, $4, $5) RETURNING id_usuario, nombre, correo, rol, estado, creado_en',
    [nombre, correo, hashed, rol, estado]
  );
  res.status(201).json(rows[0]);
}));

app.put('/api/usuarios/:id', requireAuth, requirePermission('manageUsers'), asyncHandler(async (req, res) => {
  const id = parseIdParam(req.params.id, 'usuario');
  const { nombre, correo, rol, estado } = req.body;

  if (rol && !VALID_ROLES.has(rol)) {
    throw createHttpError(400, 'Rol de usuario inválido.');
  }
  if (estado && !VALID_USER_STATES.has(estado)) {
    throw createHttpError(400, 'Estado de usuario inválido.');
  }
  if (id === req.user.id_usuario && estado === 'Inactivo') {
    throw createHttpError(400, 'No puedes desactivar tu propia cuenta en sesión.');
  }

  const { rows } = await db.query(
    `UPDATE usuario
     SET nombre = COALESCE($1, nombre),
         correo = COALESCE($2, correo),
         rol    = COALESCE($3, rol),
         estado = COALESCE($4, estado)
     WHERE id_usuario = $5
     RETURNING id_usuario, nombre, correo, rol, estado, creado_en`,
    [
      nombre ? String(nombre).trim() : null,
      correo ? String(correo).trim().toLowerCase() : null,
      rol || null,
      estado || null,
      id
    ]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Usuario no encontrado.' });
  res.json(rows[0]);
}));

// ---------------------------------------------------------------------------
// Cisternas y Tinacos (RF-03)
// ---------------------------------------------------------------------------
app.get('/api/cisternas', requireAuth, asyncHandler(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM cisterna ORDER BY id_cisterna ASC');
  res.json(rows);
}));

app.post('/api/cisternas', requireAuth, requirePermission('manageCisterns'), asyncHandler(async (req, res) => {
  const nombre = String(req.body.nombre || '').trim();
  const tipo = String(req.body.tipo || 'Cisterna').trim();
  const edificio = String(req.body.edificio || 'General').trim();
  const ubicacion = String(req.body.ubicacion || '').trim();
  const capacidad = parsePositiveInt(req.body.capacidad, 'La capacidad');
  const estado = String(req.body.estado || 'Activa').trim();

  if (!nombre || !ubicacion) {
    throw createHttpError(400, 'Nombre y ubicación del depósito son obligatorios.');
  }
  if (!VALID_DEPOSIT_TYPES.has(tipo)) {
    throw createHttpError(400, 'El tipo debe ser Cisterna o Tinaco.');
  }
  if (!VALID_DEPOSIT_STATES.has(estado)) {
    throw createHttpError(400, 'Estado de depósito inválido.');
  }

  const { rows } = await db.query(
    'INSERT INTO cisterna (nombre, tipo, edificio, ubicacion, capacidad, estado) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
    [nombre, tipo, edificio, ubicacion, capacidad, estado]
  );
  res.status(201).json(rows[0]);
}));

app.put('/api/cisternas/:id', requireAuth, requirePermission('manageCisterns'), asyncHandler(async (req, res) => {
  const id = parseIdParam(req.params.id, 'depósito');
  const { nombre, tipo, edificio, ubicacion, capacidad, estado } = req.body;

  if (tipo && !VALID_DEPOSIT_TYPES.has(tipo)) {
    throw createHttpError(400, 'Tipo de depósito inválido.');
  }
  if (estado && !VALID_DEPOSIT_STATES.has(estado)) {
    throw createHttpError(400, 'Estado de depósito inválido.');
  }
  const capVal = capacidad !== undefined ? parsePositiveInt(capacidad, 'La capacidad') : null;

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
    [
      nombre ? String(nombre).trim() : null,
      tipo || null,
      edificio ? String(edificio).trim() : null,
      ubicacion ? String(ubicacion).trim() : null,
      capVal,
      estado || null,
      id
    ]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Depósito no encontrado.' });
  res.json(rows[0]);
}));

// ---------------------------------------------------------------------------
// Lecturas de nivel (RF-04, RF-12)
// ---------------------------------------------------------------------------
app.get('/api/lecturas', requireAuth, asyncHandler(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM lectura ORDER BY fecha DESC, id_lectura DESC');
  res.json(rows);
}));

app.post('/api/lecturas', requireAuth, requirePermission('recordReadings'), asyncHandler(async (req, res) => {
  const idCisterna = parseIdParam(req.body.id_cisterna, 'depósito');
  const nivel = Number(req.body.nivel);
  if (!Number.isFinite(nivel) || nivel < 0 || nivel > 100) {
    throw createHttpError(400, 'El nivel debe ser un porcentaje entre 0 y 100.');
  }
  const fecha = normalizeTimestamp(req.body.fecha) || getMexicoNowTimestamp();
  const origen = req.body.origen === 'Sensor' ? 'Sensor' : 'Manual';
  const observaciones = String(req.body.observaciones || '').trim();

  const { rows } = await db.query(
    'INSERT INTO lectura (id_cisterna, fecha, nivel, usuario, observaciones, origen) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
    [idCisterna, fecha, nivel, req.user.nombre, observaciones, origen]
  );
  res.status(201).json(rows[0]);
}));

// ---------------------------------------------------------------------------
// Consumos (RF-05, RF-06, RF-13)
// ---------------------------------------------------------------------------
app.get('/api/consumos', requireAuth, asyncHandler(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM consumo ORDER BY fecha DESC, id_consumo DESC');
  res.json(rows);
}));

app.post('/api/consumos', requireAuth, requirePermission('recordConsumption'), asyncHandler(async (req, res) => {
  const fecha = String(req.body.fecha || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    throw createHttpError(400, 'La fecha debe tener formato YYYY-MM-DD.');
  }
  const idCisterna = req.body.id_cisterna ? parseIdParam(req.body.id_cisterna, 'cisterna') : null;
  const lecturaInicial = parseNonNegNumber(req.body.lectura_inicial || 0, 'Lectura inicial');
  const lecturaFinal = parseNonNegNumber(req.body.lectura_final || 0, 'Lectura final');
  if (lecturaFinal < lecturaInicial) {
    throw createHttpError(400, 'La lectura final debe ser mayor o igual a la lectura inicial.');
  }
  const litros = parsePositiveInt(req.body.litros, 'Los litros consumidos');
  const periodo = String(req.body.periodo || fecha.slice(0, 7)).slice(0, 7);
  const observaciones = String(req.body.observaciones || '').trim();

  const { rows } = await db.query(
    `INSERT INTO consumo (fecha, id_cisterna, lectura_inicial, lectura_final, litros, periodo, observaciones, usuario)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
    [fecha, idCisterna, lecturaInicial, lecturaFinal, litros, periodo, observaciones, req.user.nombre]
  );
  res.status(201).json(rows[0]);
}));

app.delete('/api/consumos/:id', requireAuth, requirePermission('recordConsumption'), asyncHandler(async (req, res) => {
  const id = parseIdParam(req.params.id, 'consumo');
  await db.query('DELETE FROM consumo WHERE id_consumo = $1', [id]);
  res.status(204).end();
}));

// ---------------------------------------------------------------------------
// Pipas (RF-07, RF-08, HU-13)
// ---------------------------------------------------------------------------
app.get('/api/pipas', requireAuth, asyncHandler(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM pipa ORDER BY fecha DESC, id_pipa DESC');
  res.json(rows);
}));

app.post('/api/pipas', requireAuth, requirePermission('managePipas'), asyncHandler(async (req, res) => {
  const fecha = String(req.body.fecha || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    throw createHttpError(400, 'La fecha debe tener formato YYYY-MM-DD.');
  }
  const idCisterna = req.body.id_cisterna ? parseIdParam(req.body.id_cisterna, 'cisterna') : null;
  const litros = parsePositiveInt(req.body.litros, 'Los litros');
  const costo = parseNonNegNumber(req.body.costo, 'El costo');
  const proveedor = String(req.body.proveedor || '').trim();
  const responsable = String(req.body.responsable || req.user.nombre).trim();
  const observaciones = String(req.body.observaciones || '').trim();

  if (!proveedor || !responsable) {
    throw createHttpError(400, 'Proveedor y responsable son obligatorios.');
  }

  const { rows } = await db.query(
    `INSERT INTO pipa (fecha, id_cisterna, litros, costo, proveedor, responsable, observaciones)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [fecha, idCisterna, litros, costo, proveedor, responsable, observaciones]
  );
  res.status(201).json(rows[0]);
}));

app.delete('/api/pipas/:id', requireAuth, requirePermission('managePipas'), asyncHandler(async (req, res) => {
  const id = parseIdParam(req.params.id, 'pipa');
  await db.query('DELETE FROM pipa WHERE id_pipa = $1', [id]);
  res.status(204).end();
}));

// ---------------------------------------------------------------------------
// Fugas (RF-09, RF-10, RF-11, CP-03) — Folio atómico en servidor + foto separada
// ---------------------------------------------------------------------------
app.get('/api/fugas', requireAuth, asyncHandler(async (req, res) => {
  const { rows } = await db.query(FUGA_LIST_SQL);
  res.json(rows);
}));

app.get('/api/fugas/:id/foto', requireAuth, asyncHandler(async (req, res) => {
  const id = parseIdParam(req.params.id, 'fuga');
  const { rows } = await db.query('SELECT fotografia FROM fuga WHERE id_fuga = $1 LIMIT 1', [id]);
  const raw = rows[0] && rows[0].fotografia;
  if (!raw) return res.status(404).send('Not found');

  const match = VALID_DATA_IMAGE_RE.exec(String(raw).trim());
  if (!match) return res.status(404).send('Not found');

  const ext = match[1].toLowerCase() === 'jpg' ? 'jpeg' : match[1].toLowerCase();
  const buf = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  res.setHeader('Content-Type', `image/${ext}`);
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.send(buf);
}));

async function generateNextFolio(year) {
  const prefix = `FUG-${year}-`;
  const { rows } = await db.query(
    `SELECT COALESCE(MAX(CAST(SUBSTRING(folio FROM '(\\d+)$') AS INTEGER)), 0)::int AS max_num
     FROM fuga
     WHERE folio LIKE $1`,
    [prefix + '%']
  );
  const nextNum = (rows[0] ? rows[0].max_num : 0) + 1;
  return prefix + String(nextNum).padStart(4, '0');
}

app.post('/api/fugas', requireAuth, requirePermission('reportLeak'), asyncHandler(async (req, res) => {
  const ubicacion = String(req.body.ubicacion || '').trim();
  const edificio = String(req.body.edificio || 'General').trim();
  const tipo = String(req.body.tipo || 'General').trim();
  const descripcion = String(req.body.descripcion || '').trim();
  const prioridad = String(req.body.prioridad || '').trim();
  const fotografia = validatePhotoDataUrl(req.body.fotografia);
  const fechaReporte = normalizeTimestamp(req.body.fecha_reporte) || getMexicoNowTimestamp();
  const litrosEst = Math.max(
    0,
    Math.round(
      Number(
        req.body.litros_desperdiciados_est ||
        (prioridad === 'Alta' ? 900 : prioridad === 'Media' ? 400 : 150)
      )
    )
  );

  if (!ubicacion || !descripcion || !VALID_PRIORITIES.has(prioridad)) {
    throw createHttpError(400, 'Ubicación, descripción y prioridad válida (Alta, Media o Baja) son obligatorias.');
  }

  const year = getMexicoYear();
  let created = null;

  // Reintentar hasta 3 veces si dos reportes simultáneos eligen el mismo folio
  for (let attempt = 0; attempt < 3; attempt++) {
    const folio = await generateNextFolio(year);
    try {
      const { rows } = await db.query(
        `INSERT INTO fuga (folio, ubicacion, edificio, tipo, descripcion, fotografia, fecha_reporte, prioridad, estado, fecha_atencion, litros_desperdiciados_est, usuario_reporta)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'Pendiente', NULL, $9, $10)
         RETURNING id_fuga, folio, ubicacion, edificio, tipo, descripcion,
                   CASE WHEN fotografia IS NOT NULL AND fotografia <> '' THEN '/api/fugas/' || id_fuga || '/foto' ELSE '' END AS fotografia,
                   (fotografia IS NOT NULL AND fotografia <> '') AS tiene_foto,
                   fecha_reporte, prioridad, estado, fecha_atencion, litros_desperdiciados_est, usuario_reporta`,
        [folio, ubicacion, edificio, tipo, descripcion, fotografia, fechaReporte, prioridad, litrosEst, req.user.nombre]
      );
      created = rows[0];
      break;
    } catch (err) {
      if (err.code !== '23505' || attempt === 2) throw err;
    }
  }

  res.status(201).json(created);
}));

app.put('/api/fugas/:id', requireAuth, requirePermission('updateLeakStatus'), asyncHandler(async (req, res) => {
  const id = parseIdParam(req.params.id, 'fuga');
  const { estado, prioridad, fecha_atencion } = req.body;
  const hasFechaAtencion = Object.prototype.hasOwnProperty.call(req.body, 'fecha_atencion');

  if (estado && !VALID_LEAK_STATES.has(estado)) {
    throw createHttpError(400, 'Estado de fuga inválido.');
  }
  if (prioridad && !VALID_PRIORITIES.has(prioridad)) {
    throw createHttpError(400, 'Prioridad de fuga inválida.');
  }

  const { rows } = await db.query(
    `UPDATE fuga
     SET estado         = COALESCE($1, estado),
         prioridad      = COALESCE($2, prioridad),
         fecha_atencion = CASE WHEN $3::boolean THEN $4::timestamp ELSE fecha_atencion END
     WHERE id_fuga = $5
     RETURNING id_fuga, folio, ubicacion, edificio, tipo, descripcion,
               CASE WHEN fotografia IS NOT NULL AND fotografia <> '' THEN '/api/fugas/' || id_fuga || '/foto' ELSE '' END AS fotografia,
               (fotografia IS NOT NULL AND fotografia <> '') AS tiene_foto,
               fecha_reporte, prioridad, estado, fecha_atencion, litros_desperdiciados_est, usuario_reporta`,
    [estado || null, prioridad || null, hasFechaAtencion, normalizeTimestamp(fecha_atencion), id]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Fuga no encontrada.' });
  res.json(rows[0]);
}));

// ---------------------------------------------------------------------------
// Mantenimiento (RF-19, HU-17)
// ---------------------------------------------------------------------------
app.get('/api/mantenimientos', requireAuth, asyncHandler(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM mantenimiento ORDER BY fecha DESC, id_mantenimiento DESC');
  res.json(rows);
}));

app.post('/api/mantenimientos', requireAuth, requirePermission('manageMaintenance'), asyncHandler(async (req, res) => {
  const idFuga = req.body.id_fuga ? parseIdParam(req.body.id_fuga, 'fuga') : null;
  const fecha = String(req.body.fecha || '').trim();
  const actividad = String(req.body.actividad || '').trim();
  const responsable = String(req.body.responsable || req.user.nombre).trim();
  const observaciones = String(req.body.observaciones || '').trim();
  const costo = parseNonNegNumber(req.body.costo || 0, 'El costo');

  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !actividad || !responsable) {
    throw createHttpError(400, 'Fecha (YYYY-MM-DD), actividad y responsable son obligatorios.');
  }

  const { rows } = await db.query(
    `INSERT INTO mantenimiento (id_fuga, fecha, actividad, responsable, observaciones, costo)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [idFuga, fecha, actividad, responsable, observaciones, costo]
  );
  res.status(201).json(rows[0]);
}));

app.delete('/api/mantenimientos/:id', requireAuth, requirePermission('manageMaintenance'), asyncHandler(async (req, res) => {
  const id = parseIdParam(req.params.id, 'mantenimiento');
  await db.query('DELETE FROM mantenimiento WHERE id_mantenimiento = $1', [id]);
  res.status(204).end();
}));

// ---------------------------------------------------------------------------
// Metas (RF-18, HU-20)
// ---------------------------------------------------------------------------
app.get('/api/metas', requireAuth, asyncHandler(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM meta ORDER BY periodo DESC, id_meta DESC');
  res.json(rows);
}));

app.post('/api/metas', requireAuth, requirePermission('manageGoals'), asyncHandler(async (req, res) => {
  const periodo = String(req.body.periodo || '').trim();
  if (!/^\d{4}-\d{2}$/.test(periodo)) {
    throw createHttpError(400, 'El periodo debe tener formato YYYY-MM.');
  }
  const porcentaje = Number(req.body.porcentaje_reduccion);
  if (!Number.isFinite(porcentaje) || porcentaje <= 0 || porcentaje > 100) {
    throw createHttpError(400, 'El porcentaje de reducción debe estar entre 1 y 100.');
  }
  const consumoBase = Math.max(0, Math.round(Number(req.body.consumo_base || 0)));
  const consumoObjetivo = parsePositiveInt(req.body.consumo_objetivo, 'El consumo objetivo');
  const descripcion = String(req.body.descripcion || '').trim();

  const { rows } = await db.query(
    `INSERT INTO meta (periodo, porcentaje_reduccion, consumo_base, consumo_objetivo, descripcion)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [periodo, porcentaje, consumoBase, consumoObjetivo, descripcion]
  );
  res.status(201).json(rows[0]);
}));

app.delete('/api/metas/:id', requireAuth, requirePermission('manageGoals'), asyncHandler(async (req, res) => {
  const id = parseIdParam(req.params.id, 'meta');
  await db.query('DELETE FROM meta WHERE id_meta = $1', [id]);
  res.status(204).end();
}));

// ---------------------------------------------------------------------------
// Bitácora (RF-20)
// ---------------------------------------------------------------------------
app.get('/api/bitacora', requireAuth, requirePermission('manageUsers'), asyncHandler(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM bitacora ORDER BY id_bitacora DESC LIMIT 200');
  res.json(rows);
}));

app.post('/api/bitacora', requireAuth, asyncHandler(async (req, res) => {
  const modulo = String(req.body.modulo || 'General').trim().slice(0, 60);
  const accion = String(req.body.accion || 'EVENTO').trim().slice(0, 30);
  const detalle = String(req.body.detalle || '').trim();

  const { rows } = await db.query(
    'INSERT INTO bitacora (fecha, usuario, rol, modulo, accion, detalle) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
    [getMexicoNowTimestamp(), req.user.nombre, req.user.rol, modulo, accion, detalle]
  );
  res.status(201).json(rows[0]);
}));

// ---------------------------------------------------------------------------
// Configuración del plantel
// ---------------------------------------------------------------------------
const ALLOWED_SETTINGS = new Set([
  'poblacion_alumnos',
  'alerta_nivel_critico',
  'alerta_nivel_preventivo',
  'alerta_consumo_porcentaje',
  'consumo_diario_esperado',
  'periodo_linea_base',
  'periodo_actual'
]);

app.get('/api/configuracion', requireAuth, asyncHandler(async (req, res) => {
  const { rows } = await db.query('SELECT clave, valor FROM configuracion');
  res.json(mapSettingsRows(rows));
}));

app.put('/api/configuracion', requireAuth, requirePermission('manageSettings'), asyncHandler(async (req, res) => {
  const entries = Object.entries(req.body || {}).filter(([clave]) => ALLOWED_SETTINGS.has(clave));
  for (const [clave, valor] of entries) {
    if (NUMERIC_SETTINGS.has(clave)) {
      const n = Number(valor);
      if (!Number.isFinite(n) || n <= 0) {
        throw createHttpError(400, `El parámetro ${clave} debe ser un número mayor a 0.`);
      }
    }
    await db.query(
      'INSERT INTO configuracion (clave, valor) VALUES ($1, $2) ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor',
      [clave, String(valor).trim()]
    );
  }

  await db.query(
    'INSERT INTO bitacora (fecha, usuario, rol, modulo, accion, detalle) VALUES ($1, $2, $3, $4, $5, $6)',
    [getMexicoNowTimestamp(), req.user.nombre, req.user.rol, 'Configuración', 'ACTUALIZAR', 'Parámetros de población y umbrales actualizados.']
  );

  const { rows } = await db.query('SELECT clave, valor FROM configuracion');
  res.json(mapSettingsRows(rows));
}));

// ---------------------------------------------------------------------------
// Respaldo JSON y Restablecimiento de Demo (Solo Administrador)
// ---------------------------------------------------------------------------
app.get('/api/backup', requireAuth, requirePermission('manageSettings'), asyncHandler(async (req, res) => {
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

  res.json({
    exported_at: getMexicoNowTimestamp(),
    source: 'postgresql',
    settings: mapSettingsRows(cfg.rows),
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

app.post('/api/reset-demo', requireAuth, requirePermission('manageSettings'), asyncHandler(async (req, res) => {
  await seedDatabase(db.pool, { truncateFirst: true });
  await db.query(
    'INSERT INTO bitacora (fecha, usuario, rol, modulo, accion, detalle) VALUES ($1, $2, $3, $4, $5, $6)',
    [getMexicoNowTimestamp(), req.user.nombre, req.user.rol, 'Sistema', 'RESTABLECER', 'Base de datos restablecida a los datos iniciales del CBTis 166.']
  );
  res.json({ ok: true, message: 'Base de datos PostgreSQL restablecida con los datos iniciales del CBTis 166.' });
}));

// 404 explícito para rutas /api/* inexistentes
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Ruta de API no encontrada.' });
});

// ---------------------------------------------------------------------------
// Arranque del servidor
// ---------------------------------------------------------------------------
async function start() {
  try {
    await db.initDatabase(seedDatabase);
    console.log('[Gota-0] Base de datos PostgreSQL verificada e inicializada.');
    app.listen(PORT, () => {
      console.log(`[Gota-0] Servidor escuchando en http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('[Gota-0] Error al conectar o inicializar PostgreSQL:', err.message);
    process.exit(1);
  }
}

if (require.main === module) {
  start();
}

module.exports = { app, start };
