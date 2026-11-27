/* ==========================================================================
   SIMCRA - Datos Semilla Iniciales (CBTis 166)
   Incluye periodo línea base (2026-10) y periodo actual (2026-11)
   para evaluar impacto Antes vs Después (Sección 17)
   ========================================================================== */

(function (global) {
  'use strict';

  const SIMCRA = (global.SIMCRA = global.SIMCRA || {});

  SIMCRA.createSeedData = function () {
    const hash = SIMCRA.crypto.hashPassword('simcra123');

    const usuarios = [
      {
        id_usuario: 1,
        nombre: 'Ing. Roberto Mendoza',
        correo: 'admin@cbtis166.edu.mx',
        contrasena: hash,
        rol: 'administrador',
        estado: 'Activo'
      },
      {
        id_usuario: 2,
        nombre: 'Mtra. Elena Morales',
        correo: 'direccion@cbtis166.edu.mx',
        contrasena: hash,
        rol: 'direccion',
        estado: 'Activo'
      },
      {
        id_usuario: 3,
        nombre: 'C.P. Javier Salas',
        correo: 'administracion@cbtis166.edu.mx',
        contrasena: hash,
        rol: 'administracion',
        estado: 'Activo'
      },
      {
        id_usuario: 4,
        nombre: 'Téc. Miguel Ángel Torres',
        correo: 'mantenimiento@cbtis166.edu.mx',
        contrasena: hash,
        rol: 'mantenimiento',
        estado: 'Activo'
      },
      {
        id_usuario: 5,
        nombre: 'Prof. Martha Cabrera Vázquez',
        correo: 'docente@cbtis166.edu.mx',
        contrasena: hash,
        rol: 'docente',
        estado: 'Activo'
      },
      {
        id_usuario: 6,
        nombre: 'Diego Hernández (5° A)',
        correo: 'alumno@cbtis166.edu.mx',
        contrasena: hash,
        rol: 'alumno',
        estado: 'Activo'
      },
      {
        id_usuario: 7,
        nombre: 'Biol. Sofía Ramírez',
        correo: 'ambiental@cbtis166.edu.mx',
        contrasena: hash,
        rol: 'ambiental',
        estado: 'Activo'
      }
    ];

    const cisternas = [
      {
        id_cisterna: 1,
        nombre: 'Cisterna Principal',
        ubicacion: 'Edificio Administrativo y Patio Central',
        capacidad: 40000,
        estado: 'Activa'
      },
      {
        id_cisterna: 2,
        nombre: 'Cisterna Norte',
        ubicacion: 'Edificios A y B (Aulas y Sanitarios)',
        capacidad: 25000,
        estado: 'Activa'
      },
      {
        id_cisterna: 3,
        nombre: 'Cisterna Talleres',
        ubicacion: 'Área de Talleres Técnicos y Jardines',
        capacidad: 20000,
        estado: 'Activa'
      }
    ];

    const lecturas = [
      { id_lectura: 1, id_cisterna: 1, fecha: '2026-11-23T07:30', nivel: 58, usuario: 'Téc. Miguel Ángel Torres', observaciones: 'Inicio de semana escolar' },
      { id_lectura: 2, id_cisterna: 2, fecha: '2026-11-23T07:35', nivel: 76, usuario: 'Téc. Miguel Ángel Torres', observaciones: 'Nivel estable' },
      { id_lectura: 3, id_cisterna: 3, fecha: '2026-11-23T07:40', nivel: 52, usuario: 'Téc. Miguel Ángel Torres', observaciones: 'Nivel adecuado para talleres' },
      { id_lectura: 4, id_cisterna: 1, fecha: '2026-11-25T14:00', nivel: 38, usuario: 'Téc. Miguel Ángel Torres', observaciones: 'Descenso por alta demanda en receso' },
      { id_lectura: 5, id_cisterna: 2, fecha: '2026-11-25T14:10', nivel: 69, usuario: 'Téc. Miguel Ángel Torres', observaciones: 'Sin anomalías' },
      { id_lectura: 6, id_cisterna: 3, fecha: '2026-11-25T14:15', nivel: 41, usuario: 'Téc. Miguel Ángel Torres', observaciones: 'Uso moderado en jardinería' },
      { id_lectura: 7, id_cisterna: 1, fecha: '2026-11-27T08:00', nivel: 22, usuario: 'Téc. Miguel Ángel Torres', observaciones: 'Nivel crítico: solicitar pipa urgente' },
      { id_lectura: 8, id_cisterna: 2, fecha: '2026-11-27T08:05', nivel: 64, usuario: 'Téc. Miguel Ángel Torres', observaciones: 'Operación normal tras ajuste de válvulas' },
      { id_lectura: 9, id_cisterna: 3, fecha: '2026-11-27T08:10', nivel: 32, usuario: 'Téc. Miguel Ángel Torres', observaciones: 'Nivel preventivo: monitorear en turno vespertino' }
    ];

    // Consumos diarios: Octubre 2026 (Línea base - Antes) y Noviembre 2026 (Actual - Después)
    const consumos = [
      // Periodo 2026-10 (Línea base - promedio ~18,650 L/día)
      { id_consumo: 1, fecha: '2026-10-05', id_cisterna: 1, lectura_inicial: 100000, lectura_final: 118400, litros: 18400, periodo: '2026-10', observaciones: 'Inicio de medición línea base', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 2, fecha: '2026-10-08', id_cisterna: 1, lectura_inicial: 118400, lectura_final: 137900, litros: 19500, periodo: '2026-10', observaciones: 'Alta demanda en sanitarios Edificio A', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 3, fecha: '2026-10-12', id_cisterna: 2, lectura_inicial: 137900, lectura_final: 156100, litros: 18200, periodo: '2026-10', observaciones: 'Jornada regular doble turno', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 4, fecha: '2026-10-15', id_cisterna: 2, lectura_inicial: 156100, lectura_final: 175900, litros: 19800, periodo: '2026-10', observaciones: 'Posible fuga no reportada en sanitarios', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 5, fecha: '2026-10-19', id_cisterna: 3, lectura_inicial: 175900, lectura_final: 193800, litros: 17900, periodo: '2026-10', observaciones: 'Riego de jardines y limpieza', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 6, fecha: '2026-10-22', id_cisterna: 1, lectura_inicial: 193800, lectura_final: 212700, litros: 18900, periodo: '2026-10', observaciones: 'Evento escolar vespertino', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 7, fecha: '2026-10-26', id_cisterna: 2, lectura_inicial: 212700, lectura_final: 230600, litros: 17900, periodo: '2026-10', observaciones: 'Consumo habitual de lunes', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 8, fecha: '2026-10-29', id_cisterna: 1, lectura_inicial: 230600, lectura_final: 249200, litros: 18600, periodo: '2026-10', observaciones: 'Cierre de mes línea base', usuario: 'Téc. Miguel Ángel Torres' },

      // Periodo 2026-11 (Después de medidas - promedio más bajo + 1 pico anormal para RF-13)
      { id_consumo: 9, fecha: '2026-11-04', id_cisterna: 1, lectura_inicial: 249200, lectura_final: 264800, litros: 15600, periodo: '2026-11', observaciones: 'Inicio de campaña de ahorro', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 10, fecha: '2026-11-09', id_cisterna: 2, lectura_inicial: 264800, lectura_final: 279900, litros: 15100, periodo: '2026-11', observaciones: 'Reducción visible tras ajuste de llaves', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 11, fecha: '2026-11-12', id_cisterna: 1, lectura_inicial: 279900, lectura_final: 294500, litros: 14600, periodo: '2026-11', observaciones: 'Doble turno estable', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 12, fecha: '2026-11-16', id_cisterna: 3, lectura_inicial: 294500, lectura_final: 308700, litros: 14200, periodo: '2026-11', observaciones: 'Nuevo horario de riego matutino', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 13, fecha: '2026-11-19', id_cisterna: 2, lectura_inicial: 308700, lectura_final: 323600, litros: 14900, periodo: '2026-11', observaciones: 'Operación normal', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 14, fecha: '2026-11-23', id_cisterna: 1, lectura_inicial: 323600, lectura_final: 338000, litros: 14400, periodo: '2026-11', observaciones: 'Buen desempeño en sanitarios Edificio A', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 15, fecha: '2026-11-25', id_cisterna: 1, lectura_inicial: 338000, lectura_final: 359800, litros: 21800, periodo: '2026-11', observaciones: 'Pico inusual detectado - posible fuga en tubería principal', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 16, fecha: '2026-11-26', id_cisterna: 2, lectura_inicial: 359800, lectura_final: 374600, litros: 14800, periodo: '2026-11', observaciones: 'Consumo normalizado en Edificio B', usuario: 'Téc. Miguel Ángel Torres' }
    ];

    const pipas = [
      // Octubre 2026: 7 pipas = $16,800
      { id_pipa: 1, fecha: '2026-10-03', id_cisterna: 1, litros: 10000, costo: 2400, proveedor: 'Pipas Hidráulicas del Valle', responsable: 'C.P. Javier Salas', observaciones: 'Abastecimiento de inicio de mes' },
      { id_pipa: 2, fecha: '2026-10-07', id_cisterna: 2, litros: 10000, costo: 2400, proveedor: 'Pipas Hidráulicas del Valle', responsable: 'C.P. Javier Salas', observaciones: 'Refuerzo para edificios A y B' },
      { id_pipa: 3, fecha: '2026-10-11', id_cisterna: 1, litros: 10000, costo: 2400, proveedor: 'Agua Express Regional', responsable: 'C.P. Javier Salas', observaciones: 'Corte parcial de red municipal' },
      { id_pipa: 4, fecha: '2026-10-16', id_cisterna: 3, litros: 10000, costo: 2400, proveedor: 'Pipas Hidráulicas del Valle', responsable: 'C.P. Javier Salas', observaciones: 'Llenado cisterna talleres' },
      { id_pipa: 5, fecha: '2026-10-20', id_cisterna: 1, litros: 10000, costo: 2400, proveedor: 'Agua Express Regional', responsable: 'C.P. Javier Salas', observaciones: 'Demanda alta turno vespertino' },
      { id_pipa: 6, fecha: '2026-10-24', id_cisterna: 2, litros: 10000, costo: 2400, proveedor: 'Pipas Hidráulicas del Valle', responsable: 'C.P. Javier Salas', observaciones: 'Reposición semanal' },
      { id_pipa: 7, fecha: '2026-10-29', id_cisterna: 1, litros: 10000, costo: 2400, proveedor: 'Pipas Hidráulicas del Valle', responsable: 'C.P. Javier Salas', observaciones: 'Cierre de octubre' },

      // Noviembre 2026: 4 pipas = $9,500
      { id_pipa: 8, fecha: '2026-11-05', id_cisterna: 1, litros: 10000, costo: 2350, proveedor: 'Pipas Hidráulicas del Valle', responsable: 'C.P. Javier Salas', observaciones: 'Tarifa negociada por convenio' },
      { id_pipa: 9, fecha: '2026-11-12', id_cisterna: 2, litros: 10000, costo: 2400, proveedor: 'Pipas Hidráulicas del Valle', responsable: 'C.P. Javier Salas', observaciones: 'Abastecimiento programado' },
      { id_pipa: 10, fecha: '2026-11-19', id_cisterna: 3, litros: 10000, costo: 2350, proveedor: 'Agua Express Regional', responsable: 'C.P. Javier Salas', observaciones: 'Refuerzo de talleres' },
      { id_pipa: 11, fecha: '2026-11-25', id_cisterna: 1, litros: 10000, costo: 2400, proveedor: 'Pipas Hidráulicas del Valle', responsable: 'C.P. Javier Salas', observaciones: 'Apoyo por pico de consumo' }
    ];

    const fugas = [
      // Octubre (Antes: mayor tiempo de atención)
      {
        id_fuga: 1,
        folio: 'FUG-2026-0001',
        ubicacion: 'Edificio A - Sanitarios Hombres',
        tipo: 'WC / Mingitorio con fuga continua',
        descripcion: 'Fluxómetro del segundo mingitorio queda abierto tras cada descarga.',
        fotografia: '',
        fecha_reporte: '2026-10-06T09:15',
        prioridad: 'Alta',
        estado: 'Atendida',
        fecha_atencion: '2026-10-08T10:30',
        usuario_reporta: 'Diego Hernández (5° A)'
      },
      {
        id_fuga: 2,
        folio: 'FUG-2026-0002',
        ubicacion: 'Bebederos Centrales (Explanada)',
        tipo: 'Llave o válvula goteando',
        descripcion: 'Botón pulsador trabado en el bebedero izquierdo, goteo constante.',
        fotografia: '',
        fecha_reporte: '2026-10-14T11:40',
        prioridad: 'Media',
        estado: 'Atendida',
        fecha_atencion: '2026-10-15T16:10',
        usuario_reporta: 'Prof. Martha Cabrera Vázquez'
      },
      {
        id_fuga: 3,
        folio: 'FUG-2026-0003',
        ubicacion: 'Área Verde y Jardines',
        tipo: 'Tubería rota o fisurada',
        descripcion: 'Tubo de PVC con fisura junto a la jardinera principal encharcando el pasillo.',
        fotografia: '',
        fecha_reporte: '2026-10-21T08:00',
        prioridad: 'Alta',
        estado: 'Atendida',
        fecha_atencion: '2026-10-22T15:00',
        usuario_reporta: 'Téc. Miguel Ángel Torres'
      },
      // Noviembre (Después: tiempos de atención mucho menores + pendientes activas)
      {
        id_fuga: 4,
        folio: 'FUG-2026-0004',
        ubicacion: 'Edificio B - Sanitarios Planta Baja',
        tipo: 'Llave o válvula goteando',
        descripcion: 'Llave del lavabo #3 no cierra completamente y presenta chorro delgado.',
        fotografia: '',
        fecha_reporte: '2026-11-08T10:00',
        prioridad: 'Media',
        estado: 'Atendida',
        fecha_atencion: '2026-11-08T17:30',
        usuario_reporta: 'Diego Hernández (5° A)'
      },
      {
        id_fuga: 5,
        folio: 'FUG-2026-0005',
        ubicacion: 'Edificio A - Sanitarios Mujeres',
        tipo: 'WC / Mingitorio con fuga continua',
        descripcion: 'Sapo de tanque desgastado en el cubículo 2, se escucha paso continuo de agua.',
        fotografia: '',
        fecha_reporte: '2026-11-17T08:45',
        prioridad: 'Alta',
        estado: 'Atendida',
        fecha_atencion: '2026-11-17T14:15',
        usuario_reporta: 'Biol. Sofía Ramírez'
      },
      {
        id_fuga: 6,
        folio: 'FUG-2026-0006',
        ubicacion: 'Cisterna Principal (Administrativo)',
        tipo: 'Tubería rota o fisurada',
        descripcion: 'Filtración en junta de tubería de impulsión cerca de la bomba principal.',
        fotografia: '',
        fecha_reporte: '2026-11-26T13:20',
        prioridad: 'Alta',
        estado: 'En proceso',
        fecha_atencion: '',
        usuario_reporta: 'Téc. Miguel Ángel Torres'
      },
      {
        id_fuga: 7,
        folio: 'FUG-2026-0007',
        ubicacion: 'Edificio A - Sanitarios Hombres',
        tipo: 'Llave o válvula goteando',
        descripcion: 'Empaque vencido en la llave de paso del lavabo derecho.',
        fotografia: '',
        fecha_reporte: '2026-11-27T09:10',
        prioridad: 'Media',
        estado: 'Pendiente',
        fecha_atencion: '',
        usuario_reporta: 'Diego Hernández (5° A)'
      },
      {
        id_fuga: 8,
        folio: 'FUG-2026-0008',
        ubicacion: 'Bebederos Centrales (Explanada)',
        tipo: 'Bebedero con fuga',
        descripcion: 'Fuga debajo de la tarja del bebedero central al presionar la válvula.',
        fotografia: '',
        fecha_reporte: '2026-11-27T10:45',
        prioridad: 'Alta',
        estado: 'Pendiente',
        fecha_atencion: '',
        usuario_reporta: 'Diego Hernández (5° A)'
      }
    ];

    const mantenimientos = [
      {
        id_mantenimiento: 1,
        id_fuga: 1,
        fecha: '2026-10-08',
        actividad: 'Reemplazo de kit de diafragma en fluxómetro',
        responsable: 'Téc. Miguel Ángel Torres',
        observaciones: 'Se probó descarga durante 15 minutos sin goteo.',
        costo: 480
      },
      {
        id_mantenimiento: 2,
        id_fuga: 3,
        fecha: '2026-10-22',
        actividad: 'Sustitución de tramo de tubería PVC hidráulica 1"',
        responsable: 'Téc. Miguel Ángel Torres',
        observaciones: 'Se colocaron coples nuevos y se reforzó recubrimiento.',
        costo: 620
      },
      {
        id_mantenimiento: 3,
        id_fuga: 4,
        fecha: '2026-11-08',
        actividad: 'Cambio de cartucho cerámico y empaques en lavabo #3',
        responsable: 'Téc. Miguel Ángel Torres',
        observaciones: 'Se instaló aireador ahorrador de flujo.',
        costo: 210
      },
      {
        id_mantenimiento: 4,
        id_fuga: 5,
        fecha: '2026-11-17',
        actividad: 'Cambio de válvula de admisión y sapo en WC cubículo 2',
        responsable: 'Téc. Miguel Ángel Torres',
        observaciones: 'Fuga eliminada al 100%; ahorro estimado de 400 L/día.',
        costo: 340
      }
    ];

    const metas = [
      {
        id_meta: 1,
        periodo: '2026-11',
        porcentaje_reduccion: 15,
        consumo_base: 18650,
        consumo_objetivo: 15850,
        descripcion: 'Meta de reducción inicial del 15% respecto a la línea base de octubre.'
      },
      {
        id_meta: 2,
        periodo: '2026-12',
        porcentaje_reduccion: 20,
        consumo_base: 18650,
        consumo_objetivo: 14920,
        descripcion: 'Consolidación de ahorro con aireadores y cierre de fugas prioritarias.'
      }
    ];

    const bitacora = [
      {
        id_bitacora: 1,
        fecha: '2026-11-01T08:00',
        usuario: 'Ing. Roberto Mendoza',
        rol: 'administrador',
        modulo: 'Metas',
        accion: 'CREAR',
        detalle: 'Se configuró la meta de reducción del 15% para el periodo 2026-11.'
      },
      {
        id_bitacora: 2,
        fecha: '2026-11-17T14:20',
        usuario: 'Téc. Miguel Ángel Torres',
        rol: 'mantenimiento',
        modulo: 'Fugas',
        accion: 'ACTUALIZAR',
        detalle: 'Fuga FUG-2026-0005 marcada como Atendida y vinculada a mantenimiento #4.'
      },
      {
        id_bitacora: 3,
        fecha: '2026-11-25T15:10',
        usuario: 'C.P. Javier Salas',
        rol: 'administracion',
        modulo: 'Pipas',
        accion: 'CREAR',
        detalle: 'Registro de pipa de 10,000 L por $2,400 MXN (Pipas Hidráulicas del Valle).'
      },
      {
        id_bitacora: 4,
        fecha: '2026-11-27T08:15',
        usuario: 'Téc. Miguel Ángel Torres',
        rol: 'mantenimiento',
        modulo: 'Cisternas',
        accion: 'CREAR',
        detalle: 'Lectura matutina de Cisterna Principal registrada en 22% (Alerta crítica activada).'
      }
    ];

    return {
      meta_version: 1,
      settings: Object.assign({}, SIMCRA.config.DEFAULT_SETTINGS),
      usuarios: usuarios,
      cisternas: cisternas,
      lecturas: lecturas,
      consumos: consumos,
      pipas: pipas,
      fugas: fugas,
      mantenimientos: mantenimientos,
      metas: metas,
      bitacora: bitacora
    };
  };
})(window);
