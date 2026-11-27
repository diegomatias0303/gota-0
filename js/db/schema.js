/* ==========================================================================
   SIMCRA - Esquema de Entidades y Validaciones (Sección 12 del Proyecto)
   Alineado 1 a 1 con las tablas de sql/01_schema_postgres.sql
   ========================================================================== */

(function (global) {
  'use strict';

  const SIMCRA = (global.SIMCRA = global.SIMCRA || {});

  SIMCRA.schema = {
    TABLES: {
      usuarios: { pk: 'id_usuario', endpoint: '/usuarios' },
      cisternas: { pk: 'id_cisterna', endpoint: '/cisternas' },
      lecturas: { pk: 'id_lectura', endpoint: '/lecturas' },
      consumos: { pk: 'id_consumo', endpoint: '/consumos' },
      pipas: { pk: 'id_pipa', endpoint: '/pipas' },
      fugas: { pk: 'id_fuga', endpoint: '/fugas' },
      mantenimientos: { pk: 'id_mantenimiento', endpoint: '/mantenimientos' },
      metas: { pk: 'id_meta', endpoint: '/metas' },
      bitacora: { pk: 'id_bitacora', endpoint: '/bitacora' }
    },

    /**
     * Valida integridad básica antes de persistir (RNF: Integridad).
     */
    validate: function (table, record) {
      switch (table) {
        case 'usuarios':
          if (!record.nombre || !record.correo || !record.rol) {
            throw new Error('Nombre, correo y rol son obligatorios.');
          }
          break;
        case 'cisternas':
          if (!record.nombre || !record.ubicacion || !(Number(record.capacidad) > 0)) {
            throw new Error('Nombre, ubicación y capacidad mayor a 0 son obligatorios.');
          }
          break;
        case 'lecturas': {
          const nivel = Number(record.nivel);
          if (!record.id_cisterna || !record.fecha || isNaN(nivel) || nivel < 0 || nivel > 100) {
            throw new Error('Cisterna, fecha y nivel entre 0% y 100% son obligatorios.');
          }
          break;
        }
        case 'consumos':
          if (!record.fecha || !(Number(record.litros) > 0)) {
            throw new Error('Fecha y litros consumidos mayores a 0 son obligatorios.');
          }
          break;
        case 'pipas':
          if (!record.fecha || !(Number(record.litros) > 0) || !(Number(record.costo) >= 0) || !record.proveedor) {
            throw new Error('Fecha, litros, costo válido y proveedor son obligatorios.');
          }
          break;
        case 'fugas':
          if (!record.ubicacion || !record.descripcion || !record.prioridad) {
            throw new Error('Ubicación, descripción y prioridad son obligatorias.');
          }
          break;
        case 'mantenimientos':
          if (!record.fecha || !record.actividad || !record.responsable) {
            throw new Error('Fecha, actividad y responsable son obligatorios.');
          }
          break;
        case 'metas':
          if (!record.periodo || !(Number(record.porcentaje_reduccion) > 0) || !(Number(record.consumo_objetivo) > 0)) {
            throw new Error('Periodo, porcentaje de reducción y consumo objetivo son obligatorios.');
          }
          break;
        default:
          break;
      }
      return true;
    }
  };
})(window);
