-- ============================================================================
-- Gota-0 - Datos Semilla Reales del CBTis 166 para PostgreSQL / DBeaver
-- 2 Cisternas (50,000 L y 35,000 L) + 8 Tinacos de 1,200 L (2 por edificio)
-- ============================================================================

BEGIN;

INSERT INTO configuracion (clave, valor, descripcion) VALUES
('poblacion_alumnos', '1200', 'Población estudiantil aproximada del CBTis 166'),
('alerta_nivel_critico', '25', 'Porcentaje mínimo de depósito para alerta crítica (RF-12)'),
('alerta_nivel_preventivo', '35', 'Porcentaje mínimo de depósito para alerta preventiva'),
('alerta_consumo_porcentaje', '25', 'Porcentaje de exceso sobre consumo esperado para alerta (RF-13)'),
('consumo_diario_esperado', '15500', 'Consumo diario esperado en litros'),
('periodo_linea_base', '2026-10', 'Periodo de referencia Antes (Sección 17)'),
('periodo_actual', '2026-11', 'Periodo de evaluación Después (Sección 17)')
ON CONFLICT (clave) DO NOTHING;

-- Contraseña demo para todas las cuentas: simcra123
INSERT INTO usuario (nombre, correo, contrasena, rol, estado) VALUES
('Ing. Roberto Mendoza', 'admin@cbtis166.edu.mx', 'sha256:f310acf8b04a62026799d53510137e1f9d67599440d3d43c30919ec88529dafe', 'administrador', 'Activo'),
('Mtra. Elena Morales', 'direccion@cbtis166.edu.mx', 'sha256:f310acf8b04a62026799d53510137e1f9d67599440d3d43c30919ec88529dafe', 'direccion', 'Activo'),
('C.P. Javier Salas', 'administracion@cbtis166.edu.mx', 'sha256:f310acf8b04a62026799d53510137e1f9d67599440d3d43c30919ec88529dafe', 'administracion', 'Activo'),
('Téc. Miguel Ángel Torres', 'mantenimiento@cbtis166.edu.mx', 'sha256:f310acf8b04a62026799d53510137e1f9d67599440d3d43c30919ec88529dafe', 'mantenimiento', 'Activo'),
('Prof. Martha Cabrera Vázquez', 'docente@cbtis166.edu.mx', 'sha256:f310acf8b04a62026799d53510137e1f9d67599440d3d43c30919ec88529dafe', 'docente', 'Activo'),
('Diego Hernández (5° A)', 'alumno@cbtis166.edu.mx', 'sha256:f310acf8b04a62026799d53510137e1f9d67599440d3d43c30919ec88529dafe', 'alumno', 'Activo'),
('Biol. Sofía Ramírez', 'ambiental@cbtis166.edu.mx', 'sha256:f310acf8b04a62026799d53510137e1f9d67599440d3d43c30919ec88529dafe', 'ambiental', 'Activo')
ON CONFLICT (correo) DO NOTHING;

-- 2 Cisternas (50,000 L y 35,000 L) + 8 Tinacos (1,200 L c/u, 2 por cada uno de los 4 edificios)
INSERT INTO cisterna (nombre, tipo, edificio, ubicacion, capacidad, estado) VALUES
('Cisterna Principal (50k)', 'Cisterna', 'General', 'Patio Central · Abastece Edificios A y B', 50000, 'Activa'),
('Cisterna Secundaria (35k)', 'Cisterna', 'General', 'Zona Norte · Abastece Edificios C y D', 35000, 'Activa'),
('Tinaco A-1', 'Tinaco', 'Edificio A', 'Azotea Edificio A (Sanitarios Hombres)', 1200, 'Activa'),
('Tinaco A-2', 'Tinaco', 'Edificio A', 'Azotea Edificio A (Sanitarios Mujeres)', 1200, 'Activa'),
('Tinaco B-1', 'Tinaco', 'Edificio B', 'Azotea Edificio B (Sanitarios Planta Baja)', 1200, 'Activa'),
('Tinaco B-2', 'Tinaco', 'Edificio B', 'Azotea Edificio B (Sanitarios Planta Alta)', 1200, 'Activa'),
('Tinaco C-1', 'Tinaco', 'Edificio C', 'Azotea Edificio C (Laboratorios)', 1200, 'Activa'),
('Tinaco C-2', 'Tinaco', 'Edificio C', 'Azotea Edificio C (Bebederos)', 1200, 'Activa'),
('Tinaco D-1', 'Tinaco', 'Edificio D', 'Azotea Edificio D (Talleres Técnicos)', 1200, 'Activa'),
('Tinaco D-2', 'Tinaco', 'Edificio D', 'Azotea Edificio D (Administración y Jardines)', 1200, 'Activa');

INSERT INTO lectura (id_cisterna, fecha, nivel, usuario, observaciones, origen) VALUES
(1, '2026-11-27 08:15:00', 23, 'Téc. Miguel Ángel Torres', 'Nivel crítico tras doble turno: programar pipa', 'Manual'),
(2, '2026-11-27 08:15:00', 62, 'Téc. Miguel Ángel Torres', 'Nivel estable tras abastecimiento semanal', 'Manual'),
(3, '2026-11-27 08:15:00', 31, 'Téc. Miguel Ángel Torres', 'Descenso acelerado por fuga reportada', 'Manual'),
(4, '2026-11-27 08:15:00', 74, 'Téc. Miguel Ángel Torres', 'Flotador calibrado correctamente', 'Manual'),
(5, '2026-11-27 08:15:00', 82, 'Téc. Miguel Ángel Torres', 'Operación óptima', 'Manual'),
(6, '2026-11-27 08:15:00', 68, 'Téc. Miguel Ángel Torres', 'Consumo regular', 'Manual'),
(7, '2026-11-27 08:15:00', 79, 'Téc. Miguel Ángel Torres', 'Nivel adecuado para prácticas', 'Manual'),
(8, '2026-11-27 08:15:00', 34, 'Téc. Miguel Ángel Torres', 'Nivel preventivo por fuga en bebedero', 'Manual'),
(9, '2026-11-27 08:15:00', 86, 'Téc. Miguel Ángel Torres', 'Sin incidencias', 'Manual'),
(10, '2026-11-27 08:15:00', 71, 'Téc. Miguel Ángel Torres', 'Riego controlado en horario matutino', 'Manual');

INSERT INTO consumo (fecha, id_cisterna, lectura_inicial, lectura_final, litros, periodo, observaciones, usuario) VALUES
('2026-10-05', 1, 100000, 118400, 18400, '2026-10', 'Inicio línea base', 'Téc. Miguel Ángel Torres'),
('2026-10-15', 1, 156100, 175900, 19800, '2026-10', 'Alta demanda en sanitarios', 'Téc. Miguel Ángel Torres'),
('2026-10-29', 1, 230600, 249200, 18600, '2026-10', 'Cierre de octubre', 'Téc. Miguel Ángel Torres'),
('2026-11-04', 1, 249200, 264800, 15600, '2026-11', 'Inicio de campaña Gota-0', 'Téc. Miguel Ángel Torres'),
('2026-11-12', 1, 279900, 294500, 14600, '2026-11', 'Doble turno estable', 'Téc. Miguel Ángel Torres'),
('2026-11-25', 1, 338000, 359800, 21800, '2026-11', 'Pico anormal detectado', 'Téc. Miguel Ángel Torres'),
('2026-11-26', 2, 359800, 374600, 14800, '2026-11', 'Consumo normalizado', 'Téc. Miguel Ángel Torres');

INSERT INTO pipa (fecha, id_cisterna, litros, costo, proveedor, responsable, observaciones) VALUES
('2026-10-03', 1, 10000, 2400.00, 'Pipas Hidráulicas del Valle', 'C.P. Javier Salas', 'Abastecimiento inicio de mes'),
('2026-10-11', 1, 10000, 2400.00, 'Agua Express Regional', 'C.P. Javier Salas', 'Corte parcial de red municipal'),
('2026-11-05', 1, 10000, 2350.00, 'Pipas Hidráulicas del Valle', 'C.P. Javier Salas', 'Tarifa convenio'),
('2026-11-12', 2, 10000, 2400.00, 'Pipas Hidráulicas del Valle', 'C.P. Javier Salas', 'Abastecimiento programado'),
('2026-11-25', 1, 10000, 2400.00, 'Pipas Hidráulicas del Valle', 'C.P. Javier Salas', 'Apoyo tras pico de consumo');

INSERT INTO fuga (folio, ubicacion, edificio, tipo, descripcion, fecha_reporte, prioridad, estado, fecha_atencion, litros_desperdiciados_est, usuario_reporta) VALUES
('FUG-2026-0001', 'Edificio A - Sanitarios Hombres', 'Edificio A', 'WC / Mingitorio con fuga continua', 'Fluxómetro queda abierto tras descarga.', '2026-10-06 09:15:00', 'Alta', 'Atendida', '2026-10-08 10:30:00', 2800, 'Diego Hernández (5° A)'),
('FUG-2026-0006', 'Cisterna Principal (50k) · Bomba', 'General', 'Tubería rota o fisurada', 'Filtración en junta de impulsión.', '2026-11-26 13:20:00', 'Alta', 'En proceso', NULL, 1850, 'Téc. Miguel Ángel Torres'),
('FUG-2026-0007', 'Edificio A - Sanitarios Hombres', 'Edificio A', 'Llave o válvula goteando', 'Empaque vencido en lavabo derecho (baja Tinaco A-1).', '2026-11-27 09:10:00', 'Media', 'Pendiente', NULL, 380, 'Diego Hernández (5° A)'),
('FUG-2026-0008', 'Edificio C - Bebederos Centrales', 'Edificio C', 'Bebedero con fuga', 'Fuga debajo de tarja en bebedero central (afecta Tinaco C-2).', '2026-11-27 10:45:00', 'Alta', 'Pendiente', NULL, 920, 'Diego Hernández (5° A)')
ON CONFLICT (folio) DO NOTHING;

INSERT INTO meta (periodo, porcentaje_reduccion, consumo_base, consumo_objetivo, descripcion) VALUES
('2026-11', 15.00, 18650, 15850, 'Meta de reducción inicial del 15% respecto a octubre.'),
('2026-12', 20.00, 18650, 14920, 'Consolidación de ahorro en los 4 edificios y 8 tinacos.');

COMMIT;
