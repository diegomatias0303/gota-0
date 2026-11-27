/* ==========================================================================
   SIMCRA - Hash de Contraseñas y Semilla Inicial en PostgreSQL
   ========================================================================== */

'use strict';

const crypto = require('crypto');

/**
 * Hash compatible con crypto.js del cliente (sha256 salteado) y scrypt de servidor.
 */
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

async function seedDatabase(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Configuración institucional
    const settings = [
      ['poblacion_alumnos', '1200', 'Población estudiantil aproximada del CBTis 166'],
      ['alerta_nivel_critico', '25', 'Porcentaje mínimo de cisterna para alerta crítica (RF-12)'],
      ['alerta_nivel_preventivo', '35', 'Porcentaje mínimo de cisterna para alerta preventiva'],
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

    // 3. Cisternas
    const c1 = await client.query(
      "INSERT INTO cisterna (nombre, ubicacion, capacidad, estado) VALUES ('Cisterna Principal', 'Edificio Administrativo y Patio Central', 40000, 'Activa') RETURNING id_cisterna"
    );
    const c2 = await client.query(
      "INSERT INTO cisterna (nombre, ubicacion, capacidad, estado) VALUES ('Cisterna Norte', 'Edificios A y B (Aulas y Sanitarios)', 25000, 'Activa') RETURNING id_cisterna"
    );
    const c3 = await client.query(
      "INSERT INTO cisterna (nombre, ubicacion, capacidad, estado) VALUES ('Cisterna Talleres', 'Área de Talleres Técnicos y Jardines', 20000, 'Activa') RETURNING id_cisterna"
    );
    const id1 = c1.rows[0].id_cisterna;
    const id2 = c2.rows[0].id_cisterna;
    const id3 = c3.rows[0].id_cisterna;

    // 4. Lecturas de nivel
    const lecturas = [
      [id1, '2026-11-23 07:30:00', 58, 'Téc. Miguel Ángel Torres', 'Inicio de semana escolar'],
      [id2, '2026-11-23 07:35:00', 76, 'Téc. Miguel Ángel Torres', 'Nivel estable'],
      [id3, '2026-11-23 07:40:00', 52, 'Téc. Miguel Ángel Torres', 'Nivel adecuado para talleres'],
      [id1, '2026-11-25 14:00:00', 38, 'Téc. Miguel Ángel Torres', 'Descenso por alta demanda en receso'],
      [id2, '2026-11-25 14:10:00', 69, 'Téc. Miguel Ángel Torres', 'Sin anomalías'],
      [id3, '2026-11-25 14:15:00', 41, 'Téc. Miguel Ángel Torres', 'Uso moderado en jardinería'],
      [id1, '2026-11-27 08:00:00', 22, 'Téc. Miguel Ángel Torres', 'Nivel crítico: solicitar pipa urgente'],
      [id2, '2026-11-27 08:05:00', 64, 'Téc. Miguel Ángel Torres', 'Operación normal tras ajuste de válvulas'],
      [id3, '2026-11-27 08:10:00', 32, 'Téc. Miguel Ángel Torres', 'Nivel preventivo: monitorear turno vespertino']
    ];
    for (const l of lecturas) {
      await client.query(
        "INSERT INTO lectura (id_cisterna, fecha, nivel, usuario, observaciones, origen) VALUES ($1, $2, $3, $4, $5, 'Manual')",
        l
      );
    }

    // 5. Consumos (Octubre línea base + Noviembre actual)
    const consumos = [
      ['2026-10-05', id1, 100000, 118400, 18400, '2026-10', 'Inicio de medición línea base', 'Téc. Miguel Ángel Torres'],
      ['2026-10-08', id1, 118400, 137900, 19500, '2026-10', 'Alta demanda en sanitarios Edificio A', 'Téc. Miguel Ángel Torres'],
      ['2026-10-12', id2, 137900, 156100, 18200, '2026-10', 'Jornada regular doble turno', 'Téc. Miguel Ángel Torres'],
      ['2026-10-15', id2, 156100, 175900, 19800, '2026-10', 'Posible fuga no reportada en sanitarios', 'Téc. Miguel Ángel Torres'],
      ['2026-10-19', id3, 175900, 193800, 17900, '2026-10', 'Riego de jardines y limpieza', 'Téc. Miguel Ángel Torres'],
      ['2026-10-22', id1, 193800, 212700, 18900, '2026-10', 'Evento escolar vespertino', 'Téc. Miguel Ángel Torres'],
      ['2026-10-26', id2, 212700, 230600, 17900, '2026-10', 'Consumo habitual de lunes', 'Téc. Miguel Ángel Torres'],
      ['2026-10-29', id1, 230600, 249200, 18600, '2026-10', 'Cierre de mes línea base', 'Téc. Miguel Ángel Torres'],
      ['2026-11-04', id1, 249200, 264800, 15600, '2026-11', 'Inicio de campaña de ahorro', 'Téc. Miguel Ángel Torres'],
      ['2026-11-09', id2, 264800, 279900, 15100, '2026-11', 'Reducción visible tras ajuste de llaves', 'Téc. Miguel Ángel Torres'],
      ['2026-11-12', id1, 279900, 294500, 14600, '2026-11', 'Doble turno estable', 'Téc. Miguel Ángel Torres'],
      ['2026-11-16', id3, 294500, 308700, 14200, '2026-11', 'Nuevo horario de riego matutino', 'Téc. Miguel Ángel Torres'],
      ['2026-11-19', id2, 308700, 323600, 14900, '2026-11', 'Operación normal', 'Téc. Miguel Ángel Torres'],
      ['2026-11-23', id1, 323600, 338000, 14400, '2026-11', 'Buen desempeño en sanitarios Edificio A', 'Téc. Miguel Ángel Torres'],
      ['2026-11-25', id1, 338000, 359800, 21800, '2026-11', 'Pico inusual detectado - posible fuga en tubería principal', 'Téc. Miguel Ángel Torres'],
      ['2026-11-26', id2, 359800, 374600, 14800, '2026-11', 'Consumo normalizado en Edificio B', 'Téc. Miguel Ángel Torres']
    ];
    for (const c of consumos) {
      await client.query(
        'INSERT INTO consumo (fecha, id_cisterna, lectura_inicial, lectura_final, litros, periodo, observaciones, usuario) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
        c
      );
    }

    // 6. Pipas
    const pipas = [
      ['2026-10-03', id1, 10000, 2400, 'Pipas Hidráulicas del Valle', 'C.P. Javier Salas', 'Abastecimiento de inicio de mes'],
      ['2026-10-07', id2, 10000, 2400, 'Pipas Hidráulicas del Valle', 'C.P. Javier Salas', 'Refuerzo para edificios A y B'],
      ['2026-10-11', id1, 10000, 2400, 'Agua Express Regional', 'C.P. Javier Salas', 'Corte parcial de red municipal'],
      ['2026-10-16', id3, 10000, 2400, 'Pipas Hidráulicas del Valle', 'C.P. Javier Salas', 'Llenado cisterna talleres'],
      ['2026-10-20', id1, 10000, 2400, 'Agua Express Regional', 'C.P. Javier Salas', 'Demanda alta turno vespertino'],
      ['2026-10-24', id2, 10000, 2400, 'Pipas Hidráulicas del Valle', 'C.P. Javier Salas', 'Reposición semanal'],
      ['2026-10-29', id1, 10000, 2400, 'Pipas Hidráulicas del Valle', 'C.P. Javier Salas', 'Cierre de octubre'],
      ['2026-11-05', id1, 10000, 2350, 'Pipas Hidráulicas del Valle', 'C.P. Javier Salas', 'Tarifa negociada por convenio'],
      ['2026-11-12', id2, 10000, 2400, 'Pipas Hidráulicas del Valle', 'C.P. Javier Salas', 'Abastecimiento programado'],
      ['2026-11-19', id3, 10000, 2350, 'Agua Express Regional', 'C.P. Javier Salas', 'Refuerzo de talleres'],
      ['2026-11-25', id1, 10000, 2400, 'Pipas Hidráulicas del Valle', 'C.P. Javier Salas', 'Apoyo por pico de consumo']
    ];
    for (const p of pipas) {
      await client.query(
        'INSERT INTO pipa (fecha, id_cisterna, litros, costo, proveedor, responsable, observaciones) VALUES ($1,$2,$3,$4,$5,$6,$7)',
        p
      );
    }

    // 7. Fugas
    const fugasData = [
      ['FUG-2026-0001', 'Edificio A - Sanitarios Hombres', 'WC / Mingitorio con fuga continua', 'Fluxómetro del segundo mingitorio queda abierto tras cada descarga.', '', '2026-10-06 09:15:00', 'Alta', 'Atendida', '2026-10-08 10:30:00', 'Diego Hernández (5° A)'],
      ['FUG-2026-0002', 'Bebederos Centrales (Explanada)', 'Llave o válvula goteando', 'Botón pulsador trabado en el bebedero izquierdo, goteo constante.', '', '2026-10-14 11:40:00', 'Media', 'Atendida', '2026-10-15 16:10:00', 'Prof. Martha Cabrera Vázquez'],
      ['FUG-2026-0003', 'Área Verde y Jardines', 'Tubería rota o fisurada', 'Tubo de PVC con fisura junto a la jardinera principal encharcando el pasillo.', '', '2026-10-21 08:00:00', 'Alta', 'Atendida', '2026-10-22 15:00:00', 'Téc. Miguel Ángel Torres'],
      ['FUG-2026-0004', 'Edificio B - Sanitarios Planta Baja', 'Llave o válvula goteando', 'Llave del lavabo #3 no cierra completamente y presenta chorro delgado.', '', '2026-11-08 10:00:00', 'Media', 'Atendida', '2026-11-08 17:30:00', 'Diego Hernández (5° A)'],
      ['FUG-2026-0005', 'Edificio A - Sanitarios Mujeres', 'WC / Mingitorio con fuga continua', 'Sapo de tanque desgastado en el cubículo 2, se escucha paso continuo de agua.', '', '2026-11-17 08:45:00', 'Alta', 'Atendida', '2026-11-17 14:15:00', 'Biol. Sofía Ramírez'],
      ['FUG-2026-0006', 'Cisterna Principal (Administrativo)', 'Tubería rota o fisurada', 'Filtración en junta de tubería de impulsión cerca de la bomba principal.', '', '2026-11-26 13:20:00', 'Alta', 'En proceso', null, 'Téc. Miguel Ángel Torres'],
      ['FUG-2026-0007', 'Edificio A - Sanitarios Hombres', 'Llave o válvula goteando', 'Empaque vencido en la llave de paso del lavabo derecho.', '', '2026-11-27 09:10:00', 'Media', 'Pendiente', null, 'Diego Hernández (5° A)'],
      ['FUG-2026-0008', 'Bebederos Centrales (Explanada)', 'Bebedero con fuga', 'Fuga debajo de la tarja del bebedero central al presionar la válvula.', '', '2026-11-27 10:45:00', 'Alta', 'Pendiente', null, 'Diego Hernández (5° A)']
    ];
    const fugaIds = [];
    for (const f of fugasData) {
      const r = await client.query(
        'INSERT INTO fuga (folio, ubicacion, tipo, descripcion, fotografia, fecha_reporte, prioridad, estado, fecha_atencion, usuario_reporta) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id_fuga',
        f
      );
      fugaIds.push(r.rows[0].id_fuga);
    }

    // 8. Mantenimientos
    const mants = [
      [fugaIds[0], '2026-10-08', 'Reemplazo de kit de diafragma en fluxómetro', 'Téc. Miguel Ángel Torres', 'Se probó descarga durante 15 minutos sin goteo.', 480],
      [fugaIds[2], '2026-10-22', 'Sustitución de tramo de tubería PVC hidráulica 1"', 'Téc. Miguel Ángel Torres', 'Se colocaron coples nuevos y se reforzó recubrimiento.', 620],
      [fugaIds[3], '2026-11-08', 'Cambio de cartucho cerámico y empaques en lavabo #3', 'Téc. Miguel Ángel Torres', 'Se instaló aireador ahorrador de flujo.', 210],
      [fugaIds[4], '2026-11-17', 'Cambio de válvula de admisión y sapo en WC cubículo 2', 'Téc. Miguel Ángel Torres', 'Fuga eliminada al 100%; ahorro estimado de 400 L/día.', 340]
    ];
    for (const m of mants) {
      await client.query(
        'INSERT INTO mantenimiento (id_fuga, fecha, actividad, responsable, observaciones, costo) VALUES ($1,$2,$3,$4,$5,$6)',
        m
      );
    }

    // 9. Metas
    await client.query(
      "INSERT INTO meta (periodo, porcentaje_reduccion, consumo_base, consumo_objetivo, descripcion) VALUES ('2026-11', 15, 18650, 15850, 'Meta de reducción inicial del 15% respecto a la línea base de octubre.'), ('2026-12', 20, 18650, 14920, 'Consolidación de ahorro con aireadores y cierre de fugas prioritarias.')"
    );

    // 10. Bitácora
    await client.query(
      "INSERT INTO bitacora (fecha, usuario, rol, modulo, accion, detalle) VALUES ('2026-11-01 08:00:00', 'Ing. Roberto Mendoza', 'administrador', 'Sistema', 'INICIALIZAR', 'Base de datos PostgreSQL inicializada con datos base del CBTis 166.')"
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
