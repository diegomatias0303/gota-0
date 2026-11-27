-- ============================================================================
-- SIMCRA - Datos Semilla Iniciales para PostgreSQL (CBTis 166)
-- Ejecutar después de 01_schema_postgres.sql
-- ============================================================================

BEGIN;

-- Configuración institucional inicial
INSERT INTO configuracion (clave, valor, descripcion) VALUES
('poblacion_alumnos', '1200', 'Población estudiantil aproximada del CBTis 166'),
('alerta_nivel_critico', '25', 'Porcentaje mínimo de cisterna para alerta crítica (RF-12)'),
('alerta_nivel_preventivo', '35', 'Porcentaje mínimo de cisterna para alerta preventiva'),
('alerta_consumo_porcentaje', '25', 'Porcentaje de exceso sobre consumo esperado para alerta (RF-13)'),
('consumo_diario_esperado', '15500', 'Consumo diario esperado en litros'),
('periodo_linea_base', '2026-10', 'Periodo de referencia Antes (Sección 17)'),
('periodo_actual', '2026-11', 'Periodo de evaluación Después (Sección 17)')
ON CONFLICT (clave) DO NOTHING;

-- Usuarios iniciales (Contraseña de prueba para todos: simcra123 — cifrada con hash SHA-256 salteado)
INSERT INTO usuario (nombre, correo, contrasena, rol, estado) VALUES
('Ing. Roberto Mendoza', 'admin@cbtis166.edu.mx', 'sha256:f310acf8b04a62026799d53510137e1f9d67599440d3d43c30919ec88529dafe', 'administrador', 'Activo'),
('Mtra. Elena Morales', 'direccion@cbtis166.edu.mx', 'sha256:f310acf8b04a62026799d53510137e1f9d67599440d3d43c30919ec88529dafe', 'direccion', 'Activo'),
('C.P. Javier Salas', 'administracion@cbtis166.edu.mx', 'sha256:f310acf8b04a62026799d53510137e1f9d67599440d3d43c30919ec88529dafe', 'administracion', 'Activo'),
('Téc. Miguel Ángel Torres', 'mantenimiento@cbtis166.edu.mx', 'sha256:f310acf8b04a62026799d53510137e1f9d67599440d3d43c30919ec88529dafe', 'mantenimiento', 'Activo'),
('Prof. Martha Cabrera Vázquez', 'docente@cbtis166.edu.mx', 'sha256:f310acf8b04a62026799d53510137e1f9d67599440d3d43c30919ec88529dafe', 'docente', 'Activo'),
('Diego Hernández (5° A)', 'alumno@cbtis166.edu.mx', 'sha256:f310acf8b04a62026799d53510137e1f9d67599440d3d43c30919ec88529dafe', 'alumno', 'Activo'),
('Biol. Sofía Ramírez', 'ambiental@cbtis166.edu.mx', 'sha256:f310acf8b04a62026799d53510137e1f9d67599440d3d43c30919ec88529dafe', 'ambiental', 'Activo')
ON CONFLICT (correo) DO NOTHING;

-- Cisternas del plantel
INSERT INTO cisterna (nombre, ubicacion, capacidad, estado) VALUES
('Cisterna Principal', 'Edificio Administrativo y Patio Central', 40000, 'Activa'),
('Cisterna Norte', 'Edificios A y B (Aulas y Sanitarios)', 25000, 'Activa'),
('Cisterna Talleres', 'Área de Talleres Técnicos y Jardines', 20000, 'Activa');

-- Lecturas de nivel recientes
INSERT INTO lectura (id_cisterna, fecha, nivel, usuario, observaciones, origen) VALUES
(1, '2026-11-23 07:30:00', 58, 'Téc. Miguel Ángel Torres', 'Inicio de semana escolar', 'Manual'),
(2, '2026-11-23 07:35:00', 76, 'Téc. Miguel Ángel Torres', 'Nivel estable', 'Manual'),
(3, '2026-11-23 07:40:00', 52, 'Téc. Miguel Ángel Torres', 'Nivel adecuado para talleres', 'Manual'),
(1, '2026-11-27 08:00:00', 22, 'Téc. Miguel Ángel Torres', 'Nivel crítico: solicitar pipa urgente', 'Manual'),
(2, '2026-11-27 08:05:00', 64, 'Téc. Miguel Ángel Torres', 'Operación normal tras ajuste de válvulas', 'Manual'),
(3, '2026-11-27 08:10:00', 32, 'Téc. Miguel Ángel Torres', 'Nivel preventivo: monitorear turno vespertino', 'Manual');

-- Consumos diarios (Línea base octubre + noviembre)
INSERT INTO consumo (fecha, id_cisterna, lectura_inicial, lectura_final, litros, periodo, observaciones, usuario) VALUES
('2026-10-05', 1, 100000, 118400, 18400, '2026-10', 'Inicio de medición línea base', 'Téc. Miguel Ángel Torres'),
('2026-10-08', 1, 118400, 137900, 19500, '2026-10', 'Alta demanda en sanitarios Edificio A', 'Téc. Miguel Ángel Torres'),
('2026-10-15', 2, 156100, 175900, 19800, '2026-10', 'Posible fuga no reportada en sanitarios', 'Téc. Miguel Ángel Torres'),
('2026-10-29', 1, 230600, 249200, 18600, '2026-10', 'Cierre de mes línea base', 'Téc. Miguel Ángel Torres'),
('2026-11-04', 1, 249200, 264800, 15600, '2026-11', 'Inicio de campaña de ahorro', 'Téc. Miguel Ángel Torres'),
('2026-11-12', 1, 279900, 294500, 14600, '2026-11', 'Doble turno estable', 'Téc. Miguel Ángel Torres'),
('2026-11-25', 1, 338000, 359800, 21800, '2026-11', 'Pico inusual detectado - posible fuga en tubería principal', 'Téc. Miguel Ángel Torres'),
('2026-11-26', 2, 359800, 374600, 14800, '2026-11', 'Consumo normalizado en Edificio B', 'Téc. Miguel Ángel Torres');

-- Pipas recibidas
INSERT INTO pipa (fecha, id_cisterna, litros, costo, proveedor, responsable, observaciones) VALUES
('2026-10-03', 1, 10000, 2400.00, 'Pipas Hidráulicas del Valle', 'C.P. Javier Salas', 'Abastecimiento de inicio de mes'),
('2026-10-11', 1, 10000, 2400.00, 'Agua Express Regional', 'C.P. Javier Salas', 'Corte parcial de red municipal'),
('2026-11-05', 1, 10000, 2350.00, 'Pipas Hidráulicas del Valle', 'C.P. Javier Salas', 'Tarifa negociada por convenio'),
('2026-11-12', 2, 10000, 2400.00, 'Pipas Hidráulicas del Valle', 'C.P. Javier Salas', 'Abastecimiento programado'),
('2026-11-25', 1, 10000, 2400.00, 'Pipas Hidráulicas del Valle', 'C.P. Javier Salas', 'Apoyo por pico de consumo');

-- Fugas
INSERT INTO fuga (folio, ubicacion, tipo, descripcion, fecha_reporte, prioridad, estado, fecha_atencion, usuario_reporta) VALUES
('FUG-2026-0001', 'Edificio A - Sanitarios Hombres', 'WC / Mingitorio con fuga continua', 'Fluxómetro del segundo mingitorio queda abierto tras cada descarga.', '2026-10-06 09:15:00', 'Alta', 'Atendida', '2026-10-08 10:30:00', 'Diego Hernández (5° A)'),
('FUG-2026-0004', 'Edificio B - Sanitarios Planta Baja', 'Llave o válvula goteando', 'Llave del lavabo #3 no cierra completamente.', '2026-11-08 10:00:00', 'Media', 'Atendida', '2026-11-08 17:30:00', 'Diego Hernández (5° A)'),
('FUG-2026-0006', 'Cisterna Principal (Administrativo)', 'Tubería rota o fisurada', 'Filtración en junta de tubería de impulsión cerca de la bomba principal.', '2026-11-26 13:20:00', 'Alta', 'En proceso', NULL, 'Téc. Miguel Ángel Torres'),
('FUG-2026-0007', 'Edificio A - Sanitarios Hombres', 'Llave o válvula goteando', 'Empaque vencido en la llave de paso del lavabo derecho.', '2026-11-27 09:10:00', 'Media', 'Pendiente', NULL, 'Diego Hernández (5° A)'),
('FUG-2026-0008', 'Bebederos Centrales (Explanada)', 'Bebedero con fuga', 'Fuga debajo de la tarja del bebedero central al presionar la válvula.', '2026-11-27 10:45:00', 'Alta', 'Pendiente', NULL, 'Diego Hernández (5° A)')
ON CONFLICT (folio) DO NOTHING;

-- Acciones de mantenimiento
INSERT INTO mantenimiento (id_fuga, fecha, actividad, responsable, observaciones, costo) VALUES
(1, '2026-10-08', 'Reemplazo de kit de diafragma en fluxómetro', 'Téc. Miguel Ángel Torres', 'Se probó descarga durante 15 minutos sin goteo.', 480.00),
(2, '2026-11-08', 'Cambio de cartucho cerámico y empaques en lavabo #3', 'Téc. Miguel Ángel Torres', 'Se instaló aireador ahorrador de flujo.', 210.00);

-- Metas de reducción
INSERT INTO meta (periodo, porcentaje_reduccion, consumo_base, consumo_objetivo, descripcion) VALUES
('2026-11', 15.00, 18650, 15850, 'Meta de reducción inicial del 15% respecto a la línea base de octubre.'),
('2026-12', 20.00, 18650, 14920, 'Consolidación de ahorro con aireadores y cierre de fugas prioritarias.');

COMMIT;
