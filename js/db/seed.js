/* ==========================================================================
   Gota-0 - Datos Semilla Reales del CBTis 166 (Modo localStorage)
   2 Cisternas (50,000 L y 35,000 L) + 8 Tinacos de 1,200 L (2 por edificio)
   ========================================================================== */

(function (global) {
  'use strict';

  const SIMCRA = (global.SIMCRA = global.SIMCRA || {});

  SIMCRA.createSeedData = function () {
    const hash = SIMCRA.crypto.hashPassword('simcra123');

    const usuarios = [
      { id_usuario: 1, nombre: 'Ing. Roberto Mendoza', correo: 'admin@cbtis166.edu.mx', contrasena: hash, rol: 'administrador', estado: 'Activo' },
      { id_usuario: 2, nombre: 'Mtra. Elena Morales', correo: 'direccion@cbtis166.edu.mx', contrasena: hash, rol: 'direccion', estado: 'Activo' },
      { id_usuario: 3, nombre: 'C.P. Javier Salas', correo: 'administracion@cbtis166.edu.mx', contrasena: hash, rol: 'administracion', estado: 'Activo' },
      { id_usuario: 4, nombre: 'Téc. Miguel Ángel Torres', correo: 'mantenimiento@cbtis166.edu.mx', contrasena: hash, rol: 'mantenimiento', estado: 'Activo' },
      { id_usuario: 5, nombre: 'Prof. Martha Cabrera Vázquez', correo: 'docente@cbtis166.edu.mx', contrasena: hash, rol: 'docente', estado: 'Activo' },
      { id_usuario: 6, nombre: 'Diego Hernández (5° A)', correo: 'alumno@cbtis166.edu.mx', contrasena: hash, rol: 'alumno', estado: 'Activo' },
      { id_usuario: 7, nombre: 'Biol. Sofía Ramírez', correo: 'ambiental@cbtis166.edu.mx', contrasena: hash, rol: 'ambiental', estado: 'Activo' }
    ];

    // 2 Cisternas (50,000 L y 35,000 L) + 8 Tinacos (1,200 L c/u, 2 en cada uno de los 4 edificios)
    const cisternas = [
      { id_cisterna: 1, nombre: 'Cisterna Principal (50k)', tipo: 'Cisterna', edificio: 'General', ubicacion: 'Patio Central · Abastece Edificios A y B', capacidad: 50000, estado: 'Activa' },
      { id_cisterna: 2, nombre: 'Cisterna Secundaria (35k)', tipo: 'Cisterna', edificio: 'General', ubicacion: 'Zona Norte · Abastece Edificios C y D', capacidad: 35000, estado: 'Activa' },
      { id_cisterna: 3, nombre: 'Tinaco A-1', tipo: 'Tinaco', edificio: 'Edificio A', ubicacion: 'Azotea Edificio A (Sanitarios Hombres)', capacidad: 1200, estado: 'Activa' },
      { id_cisterna: 4, nombre: 'Tinaco A-2', tipo: 'Tinaco', edificio: 'Edificio A', ubicacion: 'Azotea Edificio A (Sanitarios Mujeres)', capacidad: 1200, estado: 'Activa' },
      { id_cisterna: 5, nombre: 'Tinaco B-1', tipo: 'Tinaco', edificio: 'Edificio B', ubicacion: 'Azotea Edificio B (Sanitarios Planta Baja)', capacidad: 1200, estado: 'Activa' },
      { id_cisterna: 6, nombre: 'Tinaco B-2', tipo: 'Tinaco', edificio: 'Edificio B', ubicacion: 'Azotea Edificio B (Sanitarios Planta Alta)', capacidad: 1200, estado: 'Activa' },
      { id_cisterna: 7, nombre: 'Tinaco C-1', tipo: 'Tinaco', edificio: 'Edificio C', ubicacion: 'Azotea Edificio C (Laboratorios)', capacidad: 1200, estado: 'Activa' },
      { id_cisterna: 8, nombre: 'Tinaco C-2', tipo: 'Tinaco', edificio: 'Edificio C', ubicacion: 'Azotea Edificio C (Bebederos)', capacidad: 1200, estado: 'Activa' },
      { id_cisterna: 9, nombre: 'Tinaco D-1', tipo: 'Tinaco', edificio: 'Edificio D', ubicacion: 'Azotea Edificio D (Talleres Técnicos)', capacidad: 1200, estado: 'Activa' },
      { id_cisterna: 10, nombre: 'Tinaco D-2', tipo: 'Tinaco', edificio: 'Edificio D', ubicacion: 'Azotea Edificio D (Administración y Jardines)', capacidad: 1200, estado: 'Activa' }
    ];

    const lecturas = [
      { id_lectura: 1, id_cisterna: 1, fecha: '2026-11-25T08:00', nivel: 42, usuario: 'Téc. Miguel Ángel Torres', observaciones: 'Descenso por alta demanda en doble turno' },
      { id_lectura: 2, id_cisterna: 2, fecha: '2026-11-25T08:05', nivel: 75, usuario: 'Téc. Miguel Ángel Torres', observaciones: 'Nivel estable' },
      { id_lectura: 3, id_cisterna: 1, fecha: '2026-11-27T08:15', nivel: 23, usuario: 'Téc. Miguel Ángel Torres', observaciones: 'Nivel crítico tras doble turno: programar pipa' },
      { id_lectura: 4, id_cisterna: 2, fecha: '2026-11-27T08:15', nivel: 62, usuario: 'Téc. Miguel Ángel Torres', observaciones: 'Nivel estable tras abastecimiento semanal' },
      { id_lectura: 5, id_cisterna: 3, fecha: '2026-11-27T08:15', nivel: 31, usuario: 'Téc. Miguel Ángel Torres', observaciones: 'Descenso acelerado por fuga en sanitarios Edif. A' },
      { id_lectura: 6, id_cisterna: 4, fecha: '2026-11-27T08:15', nivel: 74, usuario: 'Téc. Miguel Ángel Torres', observaciones: 'Flotador calibrado correctamente' },
      { id_lectura: 7, id_cisterna: 5, fecha: '2026-11-27T08:15', nivel: 82, usuario: 'Téc. Miguel Ángel Torres', observaciones: 'Operación óptima' },
      { id_lectura: 8, id_cisterna: 6, fecha: '2026-11-27T08:15', nivel: 68, usuario: 'Téc. Miguel Ángel Torres', observaciones: 'Consumo regular' },
      { id_lectura: 9, id_cisterna: 7, fecha: '2026-11-27T08:15', nivel: 79, usuario: 'Téc. Miguel Ángel Torres', observaciones: 'Nivel adecuado para prácticas de laboratorio' },
      { id_lectura: 10, id_cisterna: 8, fecha: '2026-11-27T08:15', nivel: 34, usuario: 'Téc. Miguel Ángel Torres', observaciones: 'Nivel preventivo por fuga en bebedero central' },
      { id_lectura: 11, id_cisterna: 9, fecha: '2026-11-27T08:15', nivel: 86, usuario: 'Téc. Miguel Ángel Torres', observaciones: 'Sin incidencias en talleres' },
      { id_lectura: 12, id_cisterna: 10, fecha: '2026-11-27T08:15', nivel: 71, usuario: 'Téc. Miguel Ángel Torres', observaciones: 'Riego controlado en horario matutino' }
    ];

    const consumos = [
      { id_consumo: 1, fecha: '2026-10-05', id_cisterna: 1, lectura_inicial: 100000, lectura_final: 118400, litros: 18400, periodo: '2026-10', observaciones: 'Inicio de medición línea base', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 2, fecha: '2026-10-08', id_cisterna: 1, lectura_inicial: 118400, lectura_final: 137900, litros: 19500, periodo: '2026-10', observaciones: 'Alta demanda en Edificios A y B', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 3, fecha: '2026-10-12', id_cisterna: 2, lectura_inicial: 137900, lectura_final: 156100, litros: 18200, periodo: '2026-10', observaciones: 'Jornada regular doble turno', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 4, fecha: '2026-10-15', id_cisterna: 1, lectura_inicial: 156100, lectura_final: 175900, litros: 19800, periodo: '2026-10', observaciones: 'Posible fuga no reportada en sanitarios', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 5, fecha: '2026-10-19', id_cisterna: 2, lectura_inicial: 175900, lectura_final: 193800, litros: 17900, periodo: '2026-10', observaciones: 'Riego de jardines y talleres', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 6, fecha: '2026-10-22', id_cisterna: 1, lectura_inicial: 193800, lectura_final: 212700, litros: 18900, periodo: '2026-10', observaciones: 'Evento escolar vespertino', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 7, fecha: '2026-10-26', id_cisterna: 2, lectura_inicial: 212700, lectura_final: 230600, litros: 17900, periodo: '2026-10', observaciones: 'Consumo habitual de lunes', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 8, fecha: '2026-10-29', id_cisterna: 1, lectura_inicial: 230600, lectura_final: 249200, litros: 18600, periodo: '2026-10', observaciones: 'Cierre de mes línea base', usuario: 'Téc. Miguel Ángel Torres' },

      { id_consumo: 9, fecha: '2026-11-04', id_cisterna: 1, lectura_inicial: 249200, lectura_final: 264800, litros: 15600, periodo: '2026-11', observaciones: 'Inicio de campaña Gota-0', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 10, fecha: '2026-11-09', id_cisterna: 2, lectura_inicial: 264800, lectura_final: 279900, litros: 15100, periodo: '2026-11', observaciones: 'Reducción visible tras ajuste de llaves', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 11, fecha: '2026-11-12', id_cisterna: 1, lectura_inicial: 279900, lectura_final: 294500, litros: 14600, periodo: '2026-11', observaciones: 'Doble turno estable en Edificios A y B', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 12, fecha: '2026-11-16', id_cisterna: 2, lectura_inicial: 294500, lectura_final: 308700, litros: 14200, periodo: '2026-11', observaciones: 'Nuevo horario de riego matutino', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 13, fecha: '2026-11-19', id_cisterna: 2, lectura_inicial: 308700, lectura_final: 323600, litros: 14900, periodo: '2026-11', observaciones: 'Operación normal en laboratorios', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 14, fecha: '2026-11-23', id_cisterna: 1, lectura_inicial: 323600, lectura_final: 338000, litros: 14400, periodo: '2026-11', observaciones: 'Buen desempeño en Edificio A', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 15, fecha: '2026-11-25', id_cisterna: 1, lectura_inicial: 338000, lectura_final: 359800, litros: 21800, periodo: '2026-11', observaciones: 'Pico anormal detectado - revisión de tubería principal', usuario: 'Téc. Miguel Ángel Torres' },
      { id_consumo: 16, fecha: '2026-11-26', id_cisterna: 2, lectura_inicial: 359800, lectura_final: 374600, litros: 14800, periodo: '2026-11', observaciones: 'Consumo normalizado en Edificios C y D', usuario: 'Téc. Miguel Ángel Torres' }
    ];

    const pipas = [
      { id_pipa: 1, fecha: '2026-10-03', id_cisterna: 1, litros: 10000, costo: 2400, proveedor: 'Pipas Hidráulicas del Valle', responsable: 'C.P. Javier Salas', observaciones: 'Abastecimiento inicio de mes' },
      { id_pipa: 2, fecha: '2026-10-07', id_cisterna: 2, litros: 10000, costo: 2400, proveedor: 'Pipas Hidráulicas del Valle', responsable: 'C.P. Javier Salas', observaciones: 'Refuerzo cisterna 35k' },
      { id_pipa: 3, fecha: '2026-10-11', id_cisterna: 1, litros: 10000, costo: 2400, proveedor: 'Agua Express Regional', responsable: 'C.P. Javier Salas', observaciones: 'Corte parcial de red municipal' },
      { id_pipa: 4, fecha: '2026-10-16', id_cisterna: 2, litros: 10000, costo: 2400, proveedor: 'Pipas Hidráulicas del Valle', responsable: 'C.P. Javier Salas', observaciones: 'Llenado cisterna 35k' },
      { id_pipa: 5, fecha: '2026-10-20', id_cisterna: 1, litros: 10000, costo: 2400, proveedor: 'Agua Express Regional', responsable: 'C.P. Javier Salas', observaciones: 'Alta demanda turno vespertino' },
      { id_pipa: 6, fecha: '2026-10-24', id_cisterna: 1, litros: 10000, costo: 2400, proveedor: 'Pipas Hidráulicas del Valle', responsable: 'C.P. Javier Salas', observaciones: 'Reposición semanal' },
      { id_pipa: 7, fecha: '2026-10-29', id_cisterna: 2, litros: 10000, costo: 2400, proveedor: 'Pipas Hidráulicas del Valle', responsable: 'C.P. Javier Salas', observaciones: 'Cierre de octubre' },
      { id_pipa: 8, fecha: '2026-11-05', id_cisterna: 1, litros: 10000, costo: 2350, proveedor: 'Pipas Hidráulicas del Valle', responsable: 'C.P. Javier Salas', observaciones: 'Tarifa negociada por convenio' },
      { id_pipa: 9, fecha: '2026-11-12', id_cisterna: 2, litros: 10000, costo: 2400, proveedor: 'Pipas Hidráulicas del Valle', responsable: 'C.P. Javier Salas', observaciones: 'Abastecimiento programado' },
      { id_pipa: 10, fecha: '2026-11-19', id_cisterna: 2, litros: 10000, costo: 2350, proveedor: 'Agua Express Regional', responsable: 'C.P. Javier Salas', observaciones: 'Refuerzo Edificios C y D' },
      { id_pipa: 11, fecha: '2026-11-25', id_cisterna: 1, litros: 10000, costo: 2400, proveedor: 'Pipas Hidráulicas del Valle', responsable: 'C.P. Javier Salas', observaciones: 'Apoyo tras pico de consumo' }
    ];

    const fugas = [
      { id_fuga: 1, folio: 'FUG-2026-0001', ubicacion: 'Edificio A - Sanitarios Hombres', edificio: 'Edificio A', tipo: 'WC / Mingitorio con fuga continua', descripcion: 'Fluxómetro del segundo mingitorio queda abierto tras cada descarga.', fotografia: '', fecha_reporte: '2026-10-06T09:15', prioridad: 'Alta', estado: 'Atendida', fecha_atencion: '2026-10-08T10:30', litros_desperdiciados_est: 2800, usuario_reporta: 'Diego Hernández (5° A)' },
      { id_fuga: 2, folio: 'FUG-2026-0002', ubicacion: 'Edificio C - Bebederos Centrales', edificio: 'Edificio C', tipo: 'Llave o válvula goteando', descripcion: 'Botón pulsador trabado en el bebedero izquierdo, goteo constante.', fotografia: '', fecha_reporte: '2026-10-14T11:40', prioridad: 'Media', estado: 'Atendida', fecha_atencion: '2026-10-15T16:10', litros_desperdiciados_est: 1100, usuario_reporta: 'Prof. Martha Cabrera Vázquez' },
      { id_fuga: 3, folio: 'FUG-2026-0003', ubicacion: 'Edificio D - Área Verde y Jardines', edificio: 'Edificio D', tipo: 'Tubería rota o fisurada', descripcion: 'Tubo de PVC con fisura junto a la jardinera principal.', fotografia: '', fecha_reporte: '2026-10-21T08:00', prioridad: 'Alta', estado: 'Atendida', fecha_atencion: '2026-10-22T15:00', litros_desperdiciados_est: 3400, usuario_reporta: 'Téc. Miguel Ángel Torres' },
      { id_fuga: 4, folio: 'FUG-2026-0004', ubicacion: 'Edificio B - Sanitarios Planta Baja', edificio: 'Edificio B', tipo: 'Llave o válvula goteando', descripcion: 'Llave del lavabo #3 no cierra completamente y presenta chorro delgado.', fotografia: '', fecha_reporte: '2026-11-08T10:00', prioridad: 'Media', estado: 'Atendida', fecha_atencion: '2026-11-08T17:30', litros_desperdiciados_est: 420, usuario_reporta: 'Diego Hernández (5° A)' },
      { id_fuga: 5, folio: 'FUG-2026-0005', ubicacion: 'Edificio A - Sanitarios Mujeres', edificio: 'Edificio A', tipo: 'WC / Mingitorio con fuga continua', descripcion: 'Sapo de tanque desgastado en cubículo 2.', fotografia: '', fecha_reporte: '2026-11-17T08:45', prioridad: 'Alta', estado: 'Atendida', fecha_atencion: '2026-11-17T14:15', litros_desperdiciados_est: 550, usuario_reporta: 'Biol. Sofía Ramírez' },
      { id_fuga: 6, folio: 'FUG-2026-0006', ubicacion: 'Cisterna Principal (50k) · Bomba', edificio: 'General', tipo: 'Tubería rota o fisurada', descripcion: 'Filtración en junta de impulsión hacia Edificios A y B.', fotografia: '', fecha_reporte: '2026-11-26T13:20', prioridad: 'Alta', estado: 'En proceso', fecha_atencion: '', litros_desperdiciados_est: 1850, usuario_reporta: 'Téc. Miguel Ángel Torres' },
      { id_fuga: 7, folio: 'FUG-2026-0007', ubicacion: 'Edificio A - Sanitarios Hombres', edificio: 'Edificio A', tipo: 'Llave o válvula goteando', descripcion: 'Empaque vencido en la llave de paso del lavabo derecho (baja Tinaco A-1).', fotografia: '', fecha_reporte: '2026-11-27T09:10', prioridad: 'Media', estado: 'Pendiente', fecha_atencion: '', litros_desperdiciados_est: 380, usuario_reporta: 'Diego Hernández (5° A)' },
      { id_fuga: 8, folio: 'FUG-2026-0008', ubicacion: 'Edificio C - Bebederos Centrales', edificio: 'Edificio C', tipo: 'Bebedero con fuga', descripcion: 'Fuga debajo de la tarja del bebedero central (afecta Tinaco C-2).', fotografia: '', fecha_reporte: '2026-11-27T10:45', prioridad: 'Alta', estado: 'Pendiente', fecha_atencion: '', litros_desperdiciados_est: 920, usuario_reporta: 'Diego Hernández (5° A)' }
    ];

    const mantenimientos = [
      { id_mantenimiento: 1, id_fuga: 1, fecha: '2026-10-08', actividad: 'Reemplazo de kit de diafragma en fluxómetro', responsable: 'Téc. Miguel Ángel Torres', observaciones: 'Se probó descarga sin goteo.', costo: 480 },
      { id_mantenimiento: 2, id_fuga: 3, fecha: '2026-10-22', actividad: 'Sustitución de tramo de tubería PVC hidráulica 1"', responsable: 'Téc. Miguel Ángel Torres', observaciones: 'Se colocaron coples nuevos.', costo: 620 },
      { id_mantenimiento: 3, id_fuga: 4, fecha: '2026-11-08', actividad: 'Cambio de cartucho cerámico y aireador en lavabo #3', responsable: 'Téc. Miguel Ángel Torres', observaciones: 'Ahorro inmediato en Edificio B.', costo: 210 },
      { id_mantenimiento: 4, id_fuga: 5, fecha: '2026-11-17', actividad: 'Cambio de válvula de admisión y sapo en WC cubículo 2', responsable: 'Téc. Miguel Ángel Torres', observaciones: 'Fuga eliminada al 100%.', costo: 340 }
    ];

    const metas = [
      { id_meta: 1, periodo: '2026-11', porcentaje_reduccion: 15, consumo_base: 18650, consumo_objetivo: 15850, descripcion: 'Meta de reducción inicial del 15% respecto a la línea base de octubre.' },
      { id_meta: 2, periodo: '2026-12', porcentaje_reduccion: 20, consumo_base: 18650, consumo_objetivo: 14920, descripcion: 'Consolidación de ahorro en los 4 edificios y 8 tinacos.' }
    ];

    const bitacora = [
      { id_bitacora: 1, fecha: '2026-11-01T08:00', usuario: 'Ing. Roberto Mendoza', rol: 'administrador', modulo: 'Sistema', accion: 'INICIALIZAR', detalle: 'Infraestructura cargada: 2 cisternas (50,000 L y 35,000 L) y 8 tinacos de 1,200 L.' },
      { id_bitacora: 2, fecha: '2026-11-17T14:20', usuario: 'Téc. Miguel Ángel Torres', rol: 'mantenimiento', modulo: 'Fugas', accion: 'ACTUALIZAR', detalle: 'Fuga FUG-2026-0005 marcada como Atendida y vinculada a mantenimiento #4.' },
      { id_bitacora: 3, fecha: '2026-11-25T15:10', usuario: 'C.P. Javier Salas', rol: 'administracion', modulo: 'Pipas', accion: 'CREAR', detalle: 'Registro de pipa de 10,000 L por $2,400 MXN para Cisterna Principal (50k).' },
      { id_bitacora: 4, fecha: '2026-11-27T08:15', usuario: 'Téc. Miguel Ángel Torres', rol: 'mantenimiento', modulo: 'Cisternas', accion: 'CREAR', detalle: 'Lectura matutina de Cisterna Principal (50k) registrada en 23% (Alerta crítica RF-12).' }
    ];

    return {
      meta_version: 2,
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
