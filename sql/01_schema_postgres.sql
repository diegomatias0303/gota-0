-- ============================================================================
-- Gota-0 (SIMCRA) - Esquema de Base de Datos en PostgreSQL
-- Sistema Web para el Monitoreo, Control y Reducción del Consumo de Agua
-- Plantel: CBTis No. 166 | 2 Cisternas (50,000 L y 35,000 L) + 8 Tinacos (1,200 L)
-- ============================================================================

BEGIN;

-- 1. Entidad: Usuario (RF-01, RF-02, HU-01)
CREATE TABLE IF NOT EXISTS usuario (
    id_usuario   SERIAL PRIMARY KEY,
    nombre       VARCHAR(120) NOT NULL,
    correo       VARCHAR(150) NOT NULL UNIQUE,
    contrasena   VARCHAR(255) NOT NULL,
    rol          VARCHAR(30)  NOT NULL CHECK (
                     rol IN ('administrador', 'direccion', 'administracion',
                             'mantenimiento', 'docente', 'alumno', 'ambiental')
                 ),
    estado       VARCHAR(20)  NOT NULL DEFAULT 'Activo' CHECK (estado IN ('Activo', 'Inactivo')),
    creado_en    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Entidad: Cisterna / Tinaco (RF-03)
CREATE TABLE IF NOT EXISTS cisterna (
    id_cisterna  SERIAL PRIMARY KEY,
    nombre       VARCHAR(100) NOT NULL,
    tipo         VARCHAR(20)  NOT NULL DEFAULT 'Cisterna' CHECK (tipo IN ('Cisterna', 'Tinaco')),
    edificio     VARCHAR(60)  NOT NULL DEFAULT 'General',
    ubicacion    VARCHAR(180) NOT NULL,
    capacidad    INTEGER      NOT NULL CHECK (capacidad > 0), -- Litros
    estado       VARCHAR(20)  NOT NULL DEFAULT 'Activa' CHECK (estado IN ('Activa', 'Mantenimiento', 'Inactiva'))
);

-- Migración segura para bases ya creadas en Render
ALTER TABLE cisterna ADD COLUMN IF NOT EXISTS tipo VARCHAR(20) NOT NULL DEFAULT 'Cisterna';
ALTER TABLE cisterna ADD COLUMN IF NOT EXISTS edificio VARCHAR(60) NOT NULL DEFAULT 'General';

-- 3. Entidad: Lectura de nivel (RF-04, RF-12, Segunda etapa sensores)
CREATE TABLE IF NOT EXISTS lectura (
    id_lectura     SERIAL PRIMARY KEY,
    id_cisterna    INTEGER      NOT NULL REFERENCES cisterna(id_cisterna) ON DELETE CASCADE,
    fecha          TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    nivel          NUMERIC(5,2) NOT NULL CHECK (nivel >= 0 AND nivel <= 100),
    usuario        VARCHAR(120) NOT NULL,
    observaciones  TEXT,
    origen         VARCHAR(20)  NOT NULL DEFAULT 'Manual' CHECK (origen IN ('Manual', 'Sensor'))
);

CREATE INDEX IF NOT EXISTS idx_lectura_cisterna_fecha ON lectura (id_cisterna, fecha DESC);

-- 4. Entidad: Consumo de agua (RF-05, RF-06, RF-13)
CREATE TABLE IF NOT EXISTS consumo (
    id_consumo       SERIAL PRIMARY KEY,
    fecha            DATE          NOT NULL,
    id_cisterna      INTEGER       REFERENCES cisterna(id_cisterna) ON DELETE SET NULL,
    lectura_inicial  NUMERIC(12,2) DEFAULT 0 CHECK (lectura_inicial >= 0),
    lectura_final    NUMERIC(12,2) DEFAULT 0 CHECK (lectura_final >= lectura_inicial),
    litros           INTEGER       NOT NULL CHECK (litros > 0),
    periodo          CHAR(7)       NOT NULL, -- Formato YYYY-MM
    observaciones    TEXT,
    usuario          VARCHAR(120)
);

CREATE INDEX IF NOT EXISTS idx_consumo_periodo ON consumo (periodo, fecha);

-- 5. Entidad: Pipa (RF-07, RF-08, HU-04, HU-05, HU-13)
CREATE TABLE IF NOT EXISTS pipa (
    id_pipa        SERIAL PRIMARY KEY,
    fecha          DATE          NOT NULL,
    id_cisterna    INTEGER       REFERENCES cisterna(id_cisterna) ON DELETE SET NULL,
    litros         INTEGER       NOT NULL CHECK (litros > 0),
    costo          NUMERIC(10,2) NOT NULL CHECK (costo >= 0),
    proveedor      VARCHAR(150)  NOT NULL,
    responsable    VARCHAR(120)  NOT NULL,
    observaciones  TEXT
);

CREATE INDEX IF NOT EXISTS idx_pipa_fecha ON pipa (fecha DESC);

-- 6. Entidad: Fuga (RF-09, RF-10, RF-11, HU-06..08, HU-18, CP-03 + litros desperdiciados)
CREATE TABLE IF NOT EXISTS fuga (
    id_fuga                    SERIAL PRIMARY KEY,
    folio                      VARCHAR(30)  NOT NULL UNIQUE,
    ubicacion                  VARCHAR(180) NOT NULL,
    edificio                   VARCHAR(60)  NOT NULL DEFAULT 'Edificio A',
    tipo                       VARCHAR(100) NOT NULL DEFAULT 'General',
    descripcion                TEXT         NOT NULL,
    fotografia                 TEXT,
    fecha_reporte              TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    prioridad                  VARCHAR(15)  NOT NULL CHECK (prioridad IN ('Alta', 'Media', 'Baja')),
    estado                     VARCHAR(20)  NOT NULL DEFAULT 'Pendiente' CHECK (estado IN ('Pendiente', 'En proceso', 'Atendida')),
    fecha_atencion             TIMESTAMP,
    litros_desperdiciados_est  INTEGER      NOT NULL DEFAULT 350 CHECK (litros_desperdiciados_est >= 0),
    usuario_reporta            VARCHAR(120) NOT NULL
);

ALTER TABLE fuga ADD COLUMN IF NOT EXISTS edificio VARCHAR(60) NOT NULL DEFAULT 'Edificio A';
ALTER TABLE fuga ADD COLUMN IF NOT EXISTS litros_desperdiciados_est INTEGER NOT NULL DEFAULT 350;

CREATE INDEX IF NOT EXISTS idx_fuga_estado_prioridad ON fuga (estado, prioridad, fecha_reporte DESC);

-- 7. Entidad: Mantenimiento (RF-19, HU-17)
CREATE TABLE IF NOT EXISTS mantenimiento (
    id_mantenimiento  SERIAL PRIMARY KEY,
    id_fuga           INTEGER       REFERENCES fuga(id_fuga) ON DELETE SET NULL,
    fecha             DATE          NOT NULL,
    actividad         VARCHAR(200)  NOT NULL,
    responsable       VARCHAR(120)  NOT NULL,
    observaciones     TEXT,
    costo             NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (costo >= 0)
);

-- 8. Entidad: Meta de reducción (RF-18, HU-20)
CREATE TABLE IF NOT EXISTS meta (
    id_meta               SERIAL PRIMARY KEY,
    periodo               CHAR(7)      NOT NULL,
    porcentaje_reduccion  NUMERIC(5,2) NOT NULL CHECK (porcentaje_reduccion > 0 AND porcentaje_reduccion <= 100),
    consumo_base          INTEGER      DEFAULT 0,
    consumo_objetivo      INTEGER      NOT NULL CHECK (consumo_objetivo > 0),
    descripcion           TEXT
);

-- 9. Bitácora de auditoría (RF-20)
CREATE TABLE IF NOT EXISTS bitacora (
    id_bitacora  SERIAL PRIMARY KEY,
    fecha        TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    usuario      VARCHAR(120) NOT NULL,
    rol          VARCHAR(30)  NOT NULL,
    modulo       VARCHAR(60)  NOT NULL,
    accion       VARCHAR(30)  NOT NULL,
    detalle      TEXT         NOT NULL
);

-- 10. Parámetros del plantel
CREATE TABLE IF NOT EXISTS configuracion (
    clave        VARCHAR(60) PRIMARY KEY,
    valor        VARCHAR(120) NOT NULL,
    descripcion  VARCHAR(255)
);

-- ============================================================================
-- Vistas Analíticas para Dashboard y DBeaver
-- ============================================================================

DROP VIEW IF EXISTS vw_nivel_actual_cisternas;
CREATE VIEW vw_nivel_actual_cisternas AS
SELECT DISTINCT ON (c.id_cisterna)
    c.id_cisterna,
    c.nombre,
    c.tipo,
    c.edificio,
    c.ubicacion,
    c.capacidad,
    c.estado,
    l.nivel AS nivel_porcentaje,
    ROUND((c.capacidad * COALESCE(l.nivel, 0)) / 100.0) AS litros_disponibles,
    l.fecha AS ultima_lectura
FROM cisterna c
LEFT JOIN lectura l ON l.id_cisterna = c.id_cisterna
ORDER BY c.id_cisterna, l.fecha DESC;

DROP VIEW IF EXISTS vw_resumen_mensual_consumo;
CREATE VIEW vw_resumen_mensual_consumo AS
SELECT
    periodo,
    COUNT(*) AS dias_registrados,
    SUM(litros) AS total_litros,
    ROUND(AVG(litros)) AS promedio_diario_litros
FROM consumo
GROUP BY periodo
ORDER BY periodo DESC;

DROP VIEW IF EXISTS vw_gasto_mensual_pipas;
CREATE VIEW vw_gasto_mensual_pipas AS
SELECT
    TO_CHAR(fecha, 'YYYY-MM') AS periodo,
    COUNT(*) AS total_pipas,
    SUM(litros) AS total_litros,
    SUM(costo) AS gasto_total_mxn
FROM pipa
GROUP BY TO_CHAR(fecha, 'YYYY-MM')
ORDER BY periodo DESC;

DROP VIEW IF EXISTS vw_fugas_por_zona;
CREATE VIEW vw_fugas_por_zona AS
SELECT
    ubicacion,
    edificio,
    COUNT(*) AS total_reportes,
    COUNT(*) FILTER (WHERE estado <> 'Atendida') AS activas,
    SUM(litros_desperdiciados_est) AS litros_desperdiciados_est,
    ROUND(
        AVG(EXTRACT(EPOCH FROM (fecha_atencion - fecha_reporte)) / 3600.0)
        FILTER (WHERE estado = 'Atendida' AND fecha_atencion IS NOT NULL),
        1
    ) AS tiempo_promedio_horas
FROM fuga
GROUP BY ubicacion, edificio
ORDER BY total_reportes DESC;

COMMIT;
