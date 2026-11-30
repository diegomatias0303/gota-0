/* ==========================================================================
   Gota-0 - Utilidades UI, Modales XP, Globos de Notificación y Exportación CSV
   ========================================================================== */

(function (global) {
  'use strict';

  const SIMCRA = (global.SIMCRA = global.SIMCRA || {});

  const MESES = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];

  function ensureToastContainer() {
    let el = document.getElementById('simcraToastContainer');
    if (!el) {
      el = document.createElement('div');
      el.id = 'simcraToastContainer';
      el.className = 'toast-container';
      document.body.appendChild(el);
    }
    return el;
  }

  function ensureModalRoot() {
    let el = document.getElementById('simcraModalOverlay');
    if (!el) {
      el = document.createElement('div');
      el.id = 'simcraModalOverlay';
      el.className = 'modal-overlay';
      el.innerHTML =
        '<div class="modal-box" role="dialog" aria-modal="true">' +
        '  <div class="modal-header">' +
        '    <h3 id="simcraModalTitle" class="mb-0"></h3>' +
        '    <button type="button" class="xp-win-btn xp-win-close" id="simcraModalClose" aria-label="Cerrar">✕</button>' +
        '  </div>' +
        '  <div class="modal-body" id="simcraModalBody"></div>' +
        '  <div class="modal-footer" id="simcraModalFooter"></div>' +
        '</div>';
      document.body.appendChild(el);

      el.addEventListener('click', function (ev) {
        if (ev.target === el) SIMCRA.ui.closeModal();
      });
      document.getElementById('simcraModalClose').addEventListener('click', function () {
        SIMCRA.ui.closeModal();
      });
    }
    return el;
  }

  SIMCRA.ui = {
    esc: function (value) {
      return String(value === undefined || value === null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },

    fmtNumber: function (n, decimals) {
      const num = Number(n) || 0;
      return num.toLocaleString('es-MX', {
        minimumFractionDigits: decimals || 0,
        maximumFractionDigits: decimals !== undefined ? decimals : 0
      });
    },

    fmtLiters: function (n) {
      return this.fmtNumber(n, 0) + ' L';
    },

    fmtCurrency: function (n) {
      const num = Number(n) || 0;
      return num.toLocaleString('es-MX', {
        style: 'currency',
        currency: 'MXN',
        maximumFractionDigits: 2
      });
    },

    fmtDate: function (dateStr) {
      if (!dateStr) return '—';
      const parts = String(dateStr).slice(0, 10).split('-');
      if (parts.length !== 3) return dateStr;
      return parts[2] + '/' + parts[1] + '/' + parts[0];
    },

    fmtDateTime: function (dateTimeStr) {
      if (!dateTimeStr) return '—';
      const clean = String(dateTimeStr).replace(' ', 'T');
      const parts = clean.split('T');
      const d = this.fmtDate(parts[0]);
      const t = parts[1] ? parts[1].slice(0, 5) : '';
      return t ? d + ' ' + t : d;
    },

    fmtPeriod: function (periodStr) {
      if (!periodStr) return '—';
      const p = String(periodStr).split('-');
      if (p.length !== 2) return periodStr;
      const mIdx = parseInt(p[1], 10) - 1;
      return (MESES[mIdx] || p[1]) + ' ' + p[0];
    },

    fmtHours: function (h) {
      if (!h) return '—';
      return Number(h).toFixed(1) + ' h';
    },

    todayISO: function () {
      const d = new Date();
      const pad = function (n) { return String(n).padStart(2, '0'); };
      return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    },

    nowDateTimeISO: function () {
      const d = new Date();
      const pad = function (n) { return String(n).padStart(2, '0'); };
      return (
        d.getFullYear() + '-' +
        pad(d.getMonth() + 1) + '-' +
        pad(d.getDate()) + 'T' +
        pad(d.getHours()) + ':' +
        pad(d.getMinutes())
      );
    },

    toast: function (message, type) {
      const container = ensureToastContainer();
      const t = type || 'info';
      const icons = { success: '✅', warning: '⚠️', error: '❌', info: 'ℹ️' };
      const titles = {
        success: 'Gota-0 · Operación completada',
        warning: 'Gota-0 · Advertencia del sistema',
        error: 'Gota-0 · Error',
        info: 'Gota-0 · Información'
      };
      const item = document.createElement('div');
      item.className = 'toast ' + t;
      item.innerHTML =
        '<span class="toast-icon">' + (icons[t] || 'ℹ️') + '</span>' +
        '<div class="toast-body">' +
        '  <div class="toast-title">' + (titles[t] || titles.info) + '</div>' +
        '  <div>' + this.esc(message) + '</div>' +
        '</div>';
      container.appendChild(item);
      setTimeout(function () {
        if (item.parentNode) item.parentNode.removeChild(item);
      }, 4200);
    },

    openModal: function (opts) {
      const overlay = ensureModalRoot();
      document.getElementById('simcraModalTitle').textContent = opts.title || 'Detalle';
      document.getElementById('simcraModalBody').innerHTML = opts.bodyHtml || '';
      const footer = document.getElementById('simcraModalFooter');
      footer.innerHTML = opts.footerHtml || '<button type="button" class="btn btn-outline" id="simcraModalOk">Aceptar</button>';

      const okBtn = document.getElementById('simcraModalOk');
      if (okBtn) {
        okBtn.addEventListener('click', function () {
          SIMCRA.ui.closeModal();
        });
      }
      overlay.classList.add('open');
    },

    closeModal: function () {
      const overlay = document.getElementById('simcraModalOverlay');
      if (overlay) overlay.classList.remove('open');
    },

    /**
     * Comprime fotografías adjuntas (RF-10) para guardar eficientemente sin saturar localStorage.
     */
    compressImage: function (file, maxWidth) {
      return new Promise(function (resolve, reject) {
        if (!file || !file.type.startsWith('image/')) {
          reject(new Error('Selecciona un archivo de imagen válido (JPG, PNG o WebP).'));
          return;
        }
        const reader = new FileReader();
        reader.onerror = function () { reject(new Error('No se pudo leer la imagen.')); };
        reader.onload = function (ev) {
          const img = new Image();
          img.onerror = function () { reject(new Error('Imagen no válida.')); };
          img.onload = function () {
            const limit = maxWidth || 640;
            const scale = img.width > limit ? limit / img.width : 1;
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/jpeg', 0.72));
          };
          img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
      });
    },

    /**
     * Descarga datos en formato CSV compatible con Excel (UTF-8 BOM) - RF-16.
     */
    exportCSV: function (filename, headers, rows) {
      const escapeCell = function (val) {
        const str = String(val === undefined || val === null ? '' : val).replace(/"/g, '""');
        return '"' + str + '"';
      };
      const lines = [headers.map(escapeCell).join(',')];
      rows.forEach(function (r) {
        lines.push(r.map(escapeCell).join(','));
      });
      const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    },

    downloadJSON: function (filename, dataObj) {
      const blob = new Blob([JSON.stringify(dataObj, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    },

    priorityBadge: function (prioridad) {
      if (prioridad === 'Alta') return '<span class="badge badge-danger">Alta</span>';
      if (prioridad === 'Media') return '<span class="badge badge-warning">Media</span>';
      return '<span class="badge badge-neutral">Baja</span>';
    },

    leakStatusBadge: function (estado) {
      if (estado === 'Atendida') return '<span class="badge badge-eco">Atendida</span>';
      if (estado === 'En proceso') return '<span class="badge badge-primary">En proceso</span>';
      return '<span class="badge badge-danger">Pendiente</span>';
    }
  };
})(window);
