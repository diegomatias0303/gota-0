/* ==========================================================================
   Gota-0 - Hash de Contraseñas y Semilla Real del CBTis 166 en PostgreSQL
   2 Cisternas (50,000 L y 35,000 L) + 8 Tinacos de 1,200 L (2 por edificio)
   ========================================================================== */

'use strict';

const crypto = require('crypto');

function sha256Compat(plainPassword) {
  const salted = 'SIMCRA_CBTIS166::' + String(plainPassword || '');
  return 'sha256:' + crypto.createHash('sha256').update(salted, 'utf8').digest('hex');
}

function hashPasswordScrypt(plainPassword) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(plainPassword || ''), salt, 64).toString('hex');
  return 'scrypt:' + salt + ':' + derived;
}

function verifyPassword(plainPassword, storedHash) {
  if (!storedHash || !plainPassword) return false;
  if (storedHash.startsWith('scrypt:')) {
    const parts = storedHash.split(':');
    if (parts.length !== 3) return false;
    const salt = parts[1];
    const expected = Buffer.from(parts[2], 'hex');
    const actual = crypto.scryptSync(String(plainPassword), salt, 64);
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  }
  if (storedHash.startsWith('sha256:')) {
    return sha256Compat(plainPassword) === storedHash;
  }
  return false;
}

async function seedDatabase(pool, options) {
  const opts = options || {};
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    if (opts.truncateFirst) {
      await client.query(
        'TRUNCATE TABLE mantenimiento, fuga, pipa, consumo, lectura, cisterna, meta, bitacora, usuario RESTART IDENTITY CASCADE'
      );
    }

    // 1. Configuración institucional
    const settings = [
      ['poblacion_alumnos', '1200', 'Población estudiantil aproximada del CBTis 166'],
      ['alerta_nivel_critico', '25', 'Porcentaje mínimo de depósito para alerta crítica (RF-12)'],
      ['alerta_nivel_preventivo', '35', 'Porcentaje mínimo de depósito para alerta preventiva'],
      ['alerta_consumo_porcentaje', '25', 'Porcentaje de exceso sobre consumo esperado para alerta (RF-13)'],
      ['consumo_diario_esperado', '15500', 'Consumo diario esperado en litros'],
      ['periodo_linea_base', '2026-10', 'Periodo de referencia Antes (Sección 17)'],
      ['periodo_actual', '2026-11', 'Periodo de evaluación Después (Sección 17)']
    ];
    for (const [k, v, d] of settings) {
      await client.query(
        'INSERT INTO configuracion (clave, valor, descripcion) VALUES ($1, $2, $3) ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor',
        [k, v, d]
      );
    }

    // 2. Usuarios demo (contraseña: simcra123 cifrada con scrypt)
    const demoHash = hashPasswordScrypt('simcra123');
    const users = [
      ['Ing. Roberto Mendoza', 'admin@cbtis166.edu.mx', demoHash, 'administrador', 'Activo'],
      ['Mtra. Elena Morales', 'direccion@cbtis166.edu.mx', demoHash, 'direccion', 'Activo'],
      ['C.P. Javier Salas', 'administracion@cbtis166.edu.mx', demoHash, 'administracion', 'Activo'],
      ['Téc. Miguel Ángel Torres', 'mantenimiento@cbtis166.edu.mx', demoHash, 'mantenimiento', 'Activo'],
      ['Prof. Martha Cabrera Vázquez', 'docente@cbtis166.edu.mx', demoHash, 'docente', 'Activo'],
      ['Diego Hernández (5° A)', 'alumno@cbtis166.edu.mx', demoHash, 'alumno', 'Activo'],
      ['Biol. Sofía Ramírez', 'ambiental@cbtis166.edu.mx', demoHash, 'ambiental', 'Activo']
    ];
    for (const u of users) {
      await client.query(
        'INSERT INTO usuario (nombre, correo, contrasena, rol, estado) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (correo) DO NOTHING',
        u
      );
    }

    // 3. Infraestructura real CBTis 166: 2 Cisternas (50k y 35k) + 8 Tinacos (1,200 L, 2 por edificio)
    const depositos = [
      ['Cisterna Principal (50k)', 'Cisterna', 'General', 'Patio Central · Abastece Edificios A y B', 50000, 'Activa', 23, 'Nivel crítico tras doble turno: programar pipa'],
      ['Cisterna Secundaria (35k)', 'Cisterna', 'General', 'Zona Norte · Abastece Edificios C y D', 35000, 'Activa', 62, 'Nivel estable tras abastecimiento semanal'],
      ['Tinaco A-1', 'Tinaco', 'Edificio A', 'Azotea Edificio A (Sanitarios Hombres)', 1200, 'Activa', 31, 'Descenso acelerado por fuga reportada'],
      ['Tinaco A-2', 'Tinaco', 'Edificio A', 'Azotea Edificio A (Sanitarios Mujeres)', 1200, 'Activa', 74, 'Flotador calibrado correctamente'],
      ['Tinaco B-1', 'Tinaco', 'Edificio B', 'Azotea Edificio B (Sanitarios Planta Baja)', 1200, 'Activa', 82, 'Operación óptima'],
      ['Tinaco B-2', 'Tinaco', 'Edificio B', 'Azotea Edificio B (Sanitarios Planta Alta)', 1200, 'Activa', 68, 'Consumo regular'],
      ['Tinaco C-1', 'Tinaco', 'Edificio C', 'Azotea Edificio C (Laboratorios)', 1200, 'Activa', 79, 'Nivel adecuado para prácticas'],
      ['Tinaco C-2', 'Tinaco', 'Edificio C', 'Azotea Edificio C (Bebederos)', 1200, 'Activa', 34, 'Nivel preventivo por fuga en bebedero'],
      ['Tinaco D-1', 'Tinaco', 'Edificio D', 'Azotea Edificio D (Talleres Técnicos)', 1200, 'Activa', 86, 'Sin incidencias'],
      ['Tinaco D-2', 'Tinaco', 'Edificio D', 'Azotea Edificio D (Administración y Jardines)', 1200, 'Activa', 71, 'Riego controlado en horario matutino']
    ];

    const depIds = [];
    for (const d of depositos) {
      const r = await client.query(
        'INSERT INTO cisterna (nombre, tipo, edificio, ubicacion, capacidad, estado) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id_cisterna',
        [d[0], d[1], d[2], d[3], d[4], d[5]]
      );
      const id = r.rows[0].id_cisterna;
      depIds.push(id);
      // Lectura previa + lectura actual
      await client.query(
        "INSERT INTO lectura (id_cisterna, fecha, nivel, usuario, observaciones, origen) VALUES ($1, '2026-11-25 08:00:00', $2, 'Téc. Miguel Ángel Torres', 'Lectura de seguimiento anterior', 'Manual')",
        [id, Math.min(95, d[6] + 14)]
      );
      await client.query(
        "INSERT INTO lectura (id_cisterna, fecha, nivel, usuario, observaciones, origen) VALUES ($1, '2026-11-27 08:15:00', $2, 'Téc. Miguel Ángel Torres', $3, 'Manual')",
        [id, d[6], d[7]]
      );
    }

    const cis50Id = depIds[0];
    const cis35Id = depIds[1];

    // 4. Consumos (Octubre línea base + Noviembre actual)
    const consumos = [
      ['2026-10-05', cis50Id, 100000, 118400, 18400, '2026-10', 'Inicio de medición línea base', 'Téc. Miguel Ángel Torres'],
      ['2026-10-08', cis50Id, 118400, 137900, 19500, '2026-10', 'Alta demanda en Edificios A y B', 'Téc. Miguel Ángel Torres'],
      ['2026-10-12', cis35Id, 137900, 156100, 18200, '2026-10', 'Jornada regular doble turno', 'Téc. Miguel Ángel Torres'],
      ['2026-10-15', cis50Id, 156100, 175900, 19800, '2026-10', 'Posible fuga no reportada en sanitarios', 'Téc. Miguel Ángel Torres'],
      ['2026-10-19', cis35Id, 175900, 193800, 17900, '2026-10', 'Riego de jardines y talleres', 'Téc. Miguel Ángel Torres'],
      ['2026-10-22', cis50Id, 193800, 212700, 18900, '2026-10', 'Evento escolar vespertino', 'Téc. Miguel Ángel Torres'],
      ['2026-10-26', cis35Id, 212700, 230600, 17900, '2026-10', 'Consumo habitual de lunes', 'Téc. Miguel Ángel Torres'],
      ['2026-10-29', cis50Id, 230600, 249200, 18600, '2026-10', 'Cierre de mes línea base', 'Téc. Miguel Ángel Torres'],
      ['2026-11-04', cis50Id, 249200, 264800, 15600, '2026-11', 'Inicio de campaña Gota-0', 'Téc. Miguel Ángel Torres'],
      ['2026-11-09', cis35Id, 264800, 279900, 15100, '2026-11', 'Reducción visible tras ajuste de llaves', 'Téc. Miguel Ángel Torres'],
      ['2026-11-12', cis50Id, 279900, 294500, 14600, '2026-11', 'Doble turno estable en Edificios A y B', 'Téc. Miguel Ángel Torres'],
      ['2026-11-16', cis35Id, 294500, 308700, 14200, '2026-11', 'Nuevo horario de riego matutino', 'Téc. Miguel Ángel Torres'],
      ['2026-11-19', cis35Id, 308700, 323600, 14900, '2026-11', 'Operación normal en laboratorios', 'Téc. Miguel Ángel Torres'],
      ['2026-11-23', cis50Id, 323600, 338000, 14400, '2026-11', 'Buen desempeño en Edificio A', 'Téc. Miguel Ángel Torres'],
      ['2026-11-25', cis50Id, 338000, 359800, 21800, '2026-11', 'Pico anormal detectado - revisión de tubería principal', 'Téc. Miguel Ángel Torres'],
      ['2026-11-26', cis35Id, 359800, 374600, 14800, '2026-11', 'Consumo normalizado en Edificios C y D', 'Téc. Miguel Ángel Torres']
    ];
    for (const c of consumos) {
      await client.query(
        'INSERT INTO consumo (fecha, id_cisterna, lectura_inicial, lectura_final, litros, periodo, observaciones, usuario) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
        c
      );
    }

    // 5. Pipas
    const pipas = [
      ['2026-10-03', cis50Id, 10000, 2400, 'Pipas Hidráulicas del Valle', 'C.P. Javier Salas', 'Abastecimiento inicio de mes'],
      ['2026-10-07', cis35Id, 10000, 2400, 'Pipas Hidráulicas del Valle', 'C.P. Javier Salas', 'Refuerzo cisterna 35k'],
      ['2026-10-11', cis50Id, 10000, 2400, 'Agua Express Regional', 'C.P. Javier Salas', 'Corte parcial de red municipal'],
      ['2026-10-16', cis35Id, 10000, 2400, 'Pipas Hidráulicas del Valle', 'C.P. Javier Salas', 'Llenado cisterna 35k'],
      ['2026-10-20', cis50Id, 10000, 2400, 'Agua Express Regional', 'C.P. Javier Salas', 'Alta demanda turno vespertino'],
      ['2026-10-24', cis50Id, 10000, 2400, 'Pipas Hidráulicas del Valle', 'C.P. Javier Salas', 'Reposición semanal'],
      ['2026-10-29', cis35Id, 10000, 2400, 'Pipas Hidráulicas del Valle', 'C.P. Javier Salas', 'Cierre de octubre'],
      ['2026-11-05', cis50Id, 10000, 2350, 'Pipas Hidráulicas del Valle', 'C.P. Javier Salas', 'Tarifa negociada por convenio'],
      ['2026-11-12', cis35Id, 10000, 2400, 'Pipas Hidráulicas del Valle', 'C.P. Javier Salas', 'Abastecimiento programado'],
      ['2026-11-19', cis35Id, 10000, 2350, 'Agua Express Regional', 'C.P. Javier Salas', 'Refuerzo Edificios C y D'],
      ['2026-11-25', cis50Id, 10000, 2400, 'Pipas Hidráulicas del Valle', 'C.P. Javier Salas', 'Apoyo tras pico de consumo']
    ];
    for (const p of pipas) {
      await client.query(
        'INSERT INTO pipa (fecha, id_cisterna, litros, costo, proveedor, responsable, observaciones) VALUES ($1,$2,$3,$4,$5,$6,$7)',
        p
      );
    }

    // 6. Fugas con edificio y litros desperdiciados estimados
    const fugasData = [
      ['FUG-2026-0001', 'Edificio A - Sanitarios Hombres', 'Edificio A', 'WC / Mingitorio con fuga continua', 'Fluxómetro del segundo mingitorio queda abierto tras cada descarga.', '', '2026-10-06 09:15:00', 'Alta', 'Atendida', '2026-10-08 10:30:00', 2800, 'Diego Hernández (5° A)'],
      ['FUG-2026-0002', 'Edificio C - Bebederos Centrales', 'Edificio C', 'Llave o válvula goteando', 'Botón pulsador trabado en el bebedero izquierdo, goteo constante.', '', '2026-10-14 11:40:00', 'Media', 'Atendida', '2026-10-15 16:10:00', 1100, 'Prof. Martha Cabrera Vázquez'],
      ['FUG-2026-0003', 'Edificio D - Área Verde y Jardines', 'Edificio D', 'Tubería rota o fisurada', 'Tubo de PVC con fisura junto a la jardinera principal.', '', '2026-10-21 08:00:00', 'Alta', 'Atendida', '2026-10-22 15:00:00', 3400, 'Téc. Miguel Ángel Torres'],
      ['FUG-2026-0004', 'Edificio B - Sanitarios Planta Baja', 'Edificio B', 'Llave o válvula goteando', 'Llave del lavabo #3 no cierra completamente y presenta chorro delgado.', '', '2026-11-08 10:00:00', 'Media', 'Atendida', '2026-11-08 17:30:00', 420, 'Diego Hernández (5° A)'],
      ['FUG-2026-0005', 'Edificio A - Sanitarios Mujeres', 'Edificio A', 'WC / Mingitorio con fuga continua', 'Sapo de tanque desgastado en cubículo 2.', '', '2026-11-17 08:45:00', 'Alta', 'Atendida', '2026-11-17 14:15:00', 550, 'Biol. Sofía Ramírez'],
      ['FUG-2026-0006', 'Cisterna Principal (50k) · Bomba', 'General', 'Tubería rota o fisurada', 'Filtración en junta de impulsión hacia Edificios A y B.', '', '2026-11-26 13:20:00', 'Alta', 'En proceso', null, 1850, 'Téc. Miguel Ángel Torres'],
      ['FUG-2026-0007', 'Edificio A - Sanitarios Hombres', 'Edificio A', 'Llave o válvula goteando', 'Empaque vencido en la llave de paso del lavabo derecho (baja Tinaco A-1).', '', '2026-11-27 09:10:00', 'Media', 'Pendiente', null, 380, 'Diego Hernández (5° A)'],
      ['FUG-2026-0008', 'Edificio C - Bebederos Centrales', 'Edificio C', 'Bebedero con fuga', 'Fuga debajo de la tarja del bebedero central (afecta Tinaco C-2).', '', '2026-11-27 10:45:00', 'Alta', 'Pendiente', null, 920, 'Diego Hernández (5° A)']
    ];
    const fugaIds = [];
    for (const f of fugasData) {
      const r = await client.query(
        'INSERT INTO fuga (folio, ubicacion, edificio, tipo, descripcion, fotografia, fecha_reporte, prioridad, estado, fecha_atencion, litros_desperdiciados_est, usuario_reporta) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id_fuga',
        f
      );
      fugaIds.push(r.rows[0].id_fuga);
    }

    // 7. Mantenimientos
    const mants = [
      [fugaIds[0], '2026-10-08', 'Reemplazo de kit de diafragma en fluxómetro', 'Téc. Miguel Ángel Torres', 'Se probó descarga sin goteo.', 480],
      [fugaIds[2], '2026-10-22', 'Sustitución de tramo de tubería PVC hidráulica 1"', 'Téc. Miguel Ángel Torres', 'Se colocaron coples nuevos.', 620],
      [fugaIds[3], '2026-11-08', 'Cambio de cartucho cerámico y aireador en lavabo #3', 'Téc. Miguel Ángel Torres', 'Ahorro inmediato en Edificio B.', 210],
      [fugaIds[4], '2026-11-17', 'Cambio de válvula de admisión y sapo en WC cubículo 2', 'Téc. Miguel Ángel Torres', 'Fuga eliminada al 100%.', 340]
    ];
    for (const m of mants) {
      await client.query(
        'INSERT INTO mantenimiento (id_fuga, fecha, actividad, responsable, observaciones, costo) VALUES ($1,$2,$3,$4,$5,$6)',
        m
      );
    }

    // 8. Metas
    await client.query(
      "INSERT INTO meta (periodo, porcentaje_reduccion, consumo_base, consumo_objetivo, descripcion) VALUES ('2026-11', 15, 18650, 15850, 'Meta de reducción inicial del 15% respecto a octubre.'), ('2026-12', 20, 18650, 14920, 'Consolidación de ahorro en los 4 edificios y 8 tinacos.')"
    );

    // 9. Bitácora
    await client.query(
      "INSERT INTO bitacora (fecha, usuario, rol, modulo, accion, detalle) VALUES ('2026-11-27 08:20:00', 'Ing. Roberto Mendoza', 'administrador', 'Sistema', 'INICIALIZAR', 'Infraestructura real cargada: 2 cisternas (50,000 L y 35,000 L) y 8 tinacos de 1,200 L.')"
    );

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  sha256Compat,
  hashPasswordScrypt,
  verifyPassword,
  seedDatabase
};
