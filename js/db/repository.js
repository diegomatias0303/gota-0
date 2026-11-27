/* ==========================================================================
   SIMCRA - Capa de Repositorio de Datos (Adapter Pattern)
   Soporta localStorage hoy y REST API + PostgreSQL mañana sin reescribir la UI.
   ========================================================================== */

(function (global) {
  'use strict';

  const SIMCRA = (global.SIMCRA = global.SIMCRA || {});

  function readStore() {
    const raw = global.localStorage.getItem(SIMCRA.config.STORAGE_KEY);
    if (!raw) {
      const seed = SIMCRA.createSeedData();
      global.localStorage.setItem(SIMCRA.config.STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    try {
      const parsed = JSON.parse(raw);
      // Asegurar que todas las tablas existan
      const fallback = SIMCRA.createSeedData();
      Object.keys(fallback).forEach(function (k) {
        if (parsed[k] === undefined) parsed[k] = fallback[k];
      });
      return parsed;
    } catch (err) {
      const seed = SIMCRA.createSeedData();
      global.localStorage.setItem(SIMCRA.config.STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
  }

  function writeStore(db) {
    global.localStorage.setItem(SIMCRA.config.STORAGE_KEY, JSON.stringify(db));
  }

  function getNextId(items, pkField) {
    let max = 0;
    for (let i = 0; i < items.length; i++) {
      const val = Number(items[i][pkField]) || 0;
      if (val > max) max = val;
    }
    return max + 1;
  }

  function formatNowLocal() {
    const d = new Date();
    const pad = function (n) { return String(n).padStart(2, '0'); };
    return (
      d.getFullYear() + '-' +
      pad(d.getMonth() + 1) + '-' +
      pad(d.getDate()) + 'T' +
      pad(d.getHours()) + ':' +
      pad(d.getMinutes())
    );
  }

  async function apiRequest(endpoint, options) {
    const url = SIMCRA.config.API_BASE_URL + endpoint;
    const response = await fetch(url, Object.assign({
      headers: { 'Content-Type': 'application/json' }
    }, options || {}));

    if (!response.ok) {
      let errMsg = 'Error API (' + response.status + ')';
      try {
        const data = await response.json();
        if (data && data.error) errMsg = data.error;
      } catch (e) {
        const text = await response.text();
        if (text) errMsg = text;
      }
      throw new Error(errMsg);
    }
    return response.status === 204 ? null : response.json();
  }

  SIMCRA.repo = {
    isApiMode: function () {
      return SIMCRA.config.DATA_SOURCE === 'api';
    },

    request: apiRequest,

    init: function () {
      if (!this.isApiMode()) {
        readStore();
      }
    },

    list: async function (table) {
      const meta = SIMCRA.schema.TABLES[table];
      if (!meta) throw new Error('Tabla desconocida: ' + table);

      if (this.isApiMode()) {
        return apiRequest(meta.endpoint);
      }
      const db = readStore();
      return (db[table] || []).slice();
    },

    getById: async function (table, id) {
      const meta = SIMCRA.schema.TABLES[table];
      if (!meta) throw new Error('Tabla desconocida: ' + table);

      if (this.isApiMode()) {
        return apiRequest(meta.endpoint + '/' + encodeURIComponent(id));
      }
      const db = readStore();
      const items = db[table] || [];
      return items.find(function (item) {
        return String(item[meta.pk]) === String(id);
      }) || null;
    },

    create: async function (table, record, auditMeta) {
      const meta = SIMCRA.schema.TABLES[table];
      if (!meta) throw new Error('Tabla desconocida: ' + table);
      SIMCRA.schema.validate(table, record);

      if (this.isApiMode()) {
        const created = await apiRequest(meta.endpoint, {
          method: 'POST',
          body: JSON.stringify(record)
        });
        if (table !== 'bitacora' && auditMeta) {
          await this.logAudit(auditMeta.modulo || table, 'CREAR', auditMeta.detalle || ('Registro #' + created[meta.pk]));
        }
        return created;
      }

      const db = readStore();
      const items = db[table] || [];
      const newRecord = Object.assign({}, record);
      newRecord[meta.pk] = getNextId(items, meta.pk);
      items.push(newRecord);
      db[table] = items;
      writeStore(db);

      if (table !== 'bitacora' && auditMeta) {
        await this.logAudit(auditMeta.modulo || table, 'CREAR', auditMeta.detalle || ('Registro #' + newRecord[meta.pk]));
      }
      return newRecord;
    },

    update: async function (table, id, patch, auditMeta) {
      const meta = SIMCRA.schema.TABLES[table];
      if (!meta) throw new Error('Tabla desconocida: ' + table);

      if (this.isApiMode()) {
        const updated = await apiRequest(meta.endpoint + '/' + encodeURIComponent(id), {
          method: 'PUT',
          body: JSON.stringify(patch)
        });
        if (table !== 'bitacora' && auditMeta) {
          await this.logAudit(auditMeta.modulo || table, 'ACTUALIZAR', auditMeta.detalle || ('Registro #' + id));
        }
        return updated;
      }

      const db = readStore();
      const items = db[table] || [];
      const index = items.findIndex(function (item) {
        return String(item[meta.pk]) === String(id);
      });
      if (index === -1) throw new Error('Registro no encontrado en ' + table);

      const updated = Object.assign({}, items[index], patch);
      SIMCRA.schema.validate(table, updated);
      items[index] = updated;
      db[table] = items;
      writeStore(db);

      if (table !== 'bitacora' && auditMeta) {
        await this.logAudit(auditMeta.modulo || table, 'ACTUALIZAR', auditMeta.detalle || ('Registro #' + id));
      }
      return updated;
    },

    remove: async function (table, id, auditMeta) {
      const meta = SIMCRA.schema.TABLES[table];
      if (!meta) throw new Error('Tabla desconocida: ' + table);

      if (this.isApiMode()) {
        await apiRequest(meta.endpoint + '/' + encodeURIComponent(id), {
          method: 'DELETE'
        });
        if (table !== 'bitacora' && auditMeta) {
          await this.logAudit(auditMeta.modulo || table, 'ELIMINAR', auditMeta.detalle || ('Registro #' + id));
        }
        return true;
      }

      const db = readStore();
      const items = db[table] || [];
      const filtered = items.filter(function (item) {
        return String(item[meta.pk]) !== String(id);
      });
      db[table] = filtered;
      writeStore(db);

      if (table !== 'bitacora' && auditMeta) {
        await this.logAudit(auditMeta.modulo || table, 'ELIMINAR', auditMeta.detalle || ('Registro #' + id));
      }
      return true;
    },

    getSettings: async function () {
      if (this.isApiMode()) {
        return apiRequest('/configuracion');
      }
      const db = readStore();
      return Object.assign({}, SIMCRA.config.DEFAULT_SETTINGS, db.settings || {});
    },

    saveSettings: async function (newSettings) {
      if (this.isApiMode()) {
        return apiRequest('/configuracion', {
          method: 'PUT',
          body: JSON.stringify(newSettings)
        });
      }
      const db = readStore();
      db.settings = Object.assign({}, db.settings || SIMCRA.config.DEFAULT_SETTINGS, newSettings);
      writeStore(db);
      await this.logAudit('Configuración', 'ACTUALIZAR', 'Parámetros de población y umbrales actualizados.');
      return db.settings;
    },

    /**
     * RF-20: Mantener bitácora de modificaciones importantes.
     */
    logAudit: async function (modulo, accion, detalle, userOverride) {
      const current = userOverride || (SIMCRA.auth ? SIMCRA.auth.getCurrentUser() : null);
      const entry = {
        fecha: formatNowLocal(),
        usuario: current ? current.nombre : 'Sistema',
        rol: current ? current.rol : 'sistema',
        modulo: modulo,
        accion: accion,
        detalle: detalle
      };

      if (this.isApiMode()) {
        try {
          return await apiRequest('/bitacora', {
            method: 'POST',
            body: JSON.stringify(entry)
          });
        } catch (e) {
          return entry;
        }
      }

      const db = readStore();
      const logs = db.bitacora || [];
      entry.id_bitacora = getNextId(logs, 'id_bitacora');
      logs.push(entry);
      db.bitacora = logs;
      writeStore(db);
      return entry;
    },

    /**
     * RNF Respaldo: Exportar / importar copia de seguridad JSON.
     */
    exportBackup: async function () {
      if (this.isApiMode()) {
        return apiRequest('/backup');
      }
      return readStore();
    },

    importBackup: async function (payload) {
      if (this.isApiMode()) {
        throw new Error('En modo PostgreSQL realiza la restauración de base de datos desde DBeaver o pg_restore.');
      }
      if (!payload || !Array.isArray(payload.usuarios) || !Array.isArray(payload.cisternas)) {
        throw new Error('El archivo de respaldo no tiene la estructura válida de Gota-0.');
      }
      writeStore(payload);
      await this.logAudit('Respaldo', 'RESTAURAR', 'Se restauró una copia de seguridad completa en formato JSON.');
      return true;
    },

    resetDemo: async function () {
      if (this.isApiMode()) {
        return apiRequest('/reset-demo', { method: 'POST' });
      }
      const seed = SIMCRA.createSeedData();
      writeStore(seed);
      return seed;
    },

    getAllSnapshot: async function () {
      if (!this.isApiMode()) {
        return readStore();
      }
      const results = await Promise.all([
        this.getSettings(),
        this.list('usuarios'),
        this.list('cisternas'),
        this.list('lecturas'),
        this.list('consumos'),
        this.list('pipas'),
        this.list('fugas'),
        this.list('mantenimientos'),
        this.list('metas'),
        this.list('bitacora')
      ]);
      return {
        settings: results[0],
        usuarios: results[1],
        cisternas: results[2],
        lecturas: results[3],
        consumos: results[4],
        pipas: results[5],
        fugas: results[6],
        mantenimientos: results[7],
        metas: results[8],
        bitacora: results[9]
      };
    }
  };
})(window);
