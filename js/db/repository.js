/* ==========================================================================
   Gota-0 (SIMCRA) - Capa de Repositorio de Datos (Adapter Pattern)
   Soporta localStorage offline y REST API + PostgreSQL con sesión HttpOnly.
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
    const opts = Object.assign({
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' }
    }, options || {});

    const response = await fetch(url, opts);
    const rawText = response.status === 204 ? '' : await response.text();
    let parsed = null;
    if (rawText) {
      try {
        parsed = JSON.parse(rawText);
      } catch (e) {
        parsed = null;
      }
    }

    if (!response.ok) {
      if (response.status === 401 && endpoint !== '/auth/login' && endpoint !== '/auth/me') {
        try {
          global.localStorage.removeItem(SIMCRA.config.SESSION_KEY);
        } catch (e) { /* ignore */ }
        if (!/login\.html$/i.test(global.location.pathname)) {
          global.location.href = 'login.html';
        }
      }

      let errMsg = 'Error de conexión con el servidor (' + response.status + ').';
      if (parsed && parsed.error) {
        errMsg = parsed.error;
      } else if (response.status === 502 || response.status === 503 || response.status === 504) {
        errMsg = 'El servidor en Render está despertando. Espera unos segundos e intenta de nuevo.';
      } else if (rawText && !/^</.test(rawText.trim())) {
        errMsg = rawText.slice(0, 200);
      }
      const err = new Error(errMsg);
      err.status = response.status;
      throw err;
    }

    return response.status === 204 ? null : parsed;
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

      const items = await this.list(table);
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
          const det = typeof auditMeta.detalle === 'function'
            ? auditMeta.detalle(created)
            : (auditMeta.detalle || ('Registro #' + created[meta.pk]));
          await this.logAudit(auditMeta.modulo || table, 'CREAR', det);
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
        const det = typeof auditMeta.detalle === 'function'
          ? auditMeta.detalle(newRecord)
          : (auditMeta.detalle || ('Registro #' + newRecord[meta.pk]));
        await this.logAudit(auditMeta.modulo || table, 'CREAR', det);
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
            body: JSON.stringify({ modulo: modulo, accion: accion, detalle: detalle })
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

    /**
     * Obtiene toda la instantánea del sistema en UNA sola petición HTTP en modo API.
     */
    getAllSnapshot: async function () {
      if (!this.isApiMode()) {
        return readStore();
      }
      const snap = await apiRequest('/snapshot');
      snap.settings = Object.assign({}, SIMCRA.config.DEFAULT_SETTINGS, snap.settings || {});
      return snap;
    }
  };
})(window);
