/* ==========================================================================
   Gota-0 - Utilidades UI, Modales XP, Fichas "Dato Primero", Globos y CSV
   ========================================================================== */

(function (global) {
  'use strict';

  const SIMCRA = (global.SIMCRA = global.SIMCRA || {});

  const MESES = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];

  // Registro en memoria de detalles para fichas "Dato / % Primero"
  const DETAIL_STORE = {};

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
      document.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape' && el.classList.contains('open')) {
          SIMCRA.ui.closeModal();
        }
      });
    }
    return el;
  }

  // Delegación global: cualquier elemento con data-detail-key abre su ventana XP completa
  document.addEventListener('click', function (ev) {
    const trigger = ev.target.closest('[data-detail-key]');
    if (!trigger) return;
    if (ev.target.closest('button[data-stop-detail], select, a')) return;
    const key = trigger.getAttribute('data-detail-key');
    const entry = DETAIL_STORE[key];
    if (!entry) return;
    SIMCRA.ui.openModal(entry);
  });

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

    /**
     * Registra un modal de detalle completo asociado a una clave única.
     */
    registerDetail: function (key, modalOpts) {
      DETAIL_STORE[key] = modalOpts;
      return key;
    },

    /**
     * Construye HTML estructurado para ventanas de detalle XP (pares clave-valor + texto completo).
     */
    buildDetailBody: function (kvPairs, fullText, extraHtml) {
      let html = '';
      if (kvPairs && kvPairs.length) {
        html += '<div class="detail-kv-grid">' + kvPairs.map(function (pair) {
          return (
            '<div class="detail-kv">' +
            '  <div class="detail-kv-k">' + SIMCRA.ui.esc(pair.k) + '</div>' +
            '  <div class="detail-kv-v">' + (pair.raw ? pair.v : SIMCRA.ui.esc(pair.v)) + '</div>' +
            '</div>'
          );
        }).join('') + '</div>';
      }
      if (fullText) {
        html += '<div class="detail-text-box">' + SIMCRA.ui.esc(fullText) + '</div>';
      }
      if (extraHtml) {
        html += '<div class="mt-2">' + extraHtml + '</div>';
      }
      return html;
    },

    /**
     * Renderiza una Ficha Retro "Dato / Porcentaje Primero" (sin texto largo a primera vista).
     * Al hacer clic abre el diálogo Windows XP con todo el contenido completo.
     */
    renderDataTile: function (opts) {
      const key = opts.key || ('tile_' + Math.random().toString(36).slice(2, 9));
      this.registerDetail(key, {
        title: opts.modalTitle || opts.label || 'Detalle',
        bodyHtml: opts.modalBody || this.buildDetailBody(opts.kv || [], opts.description || '', opts.extraHtml || ''),
        footerHtml: opts.modalFooter || ''
      });

      const progressHtml = typeof opts.progressPct === 'number'
        ? '<div class="progress-track mt-1" style="max-width:92%;"><div class="progress-bar ' + (opts.progressTone || opts.tone || '') + '" style="width:' + Math.max(0, Math.min(100, opts.progressPct)) + '%;"></div></div>'
        : '';

      const badgeHtml = opts.badgeHtml ? '<div class="mt-1">' + opts.badgeHtml + '</div>' : '';

      return (
        '<button type="button" class="kpi-card ' + (opts.tone || '') + '" data-detail-key="' + this.esc(key) + '" title="Clic para abrir información completa">' +
        '  <div class="kpi-top">' +
        '    <span class="kpi-label">' + this.esc(opts.label) + '</span>' +
        '    <span class="kpi-open-cue">+</span>' +
        '  </div>' +
        '  <div class="kpi-body">' +
        '    <div class="kpi-value">' + this.esc(opts.value) + '</div>' +
             badgeHtml +
             progressHtml +
        '  </div>' +
        '  <div class="kpi-foot">▸ Abrir detalle</div>' +
        '</button>'
      );
    },

    toast: function (message, type) {
      const container = ensureToastContainer();
      const t = type || 'info';
      const icons = { success: '✓', warning: '!', error: '✕', info: 'i' };
      const titles = {
        success: 'Gota-0 · Operación completada',
        warning: 'Gota-0 · Aviso del sistema',
        error: 'Gota-0 · Error',
        info: 'Gota-0 · Información'
      };
      const item = document.createElement('div');
      item.className = 'toast ' + t;
      item.innerHTML =
        '<span class="toast-icon fw-700">[' + (icons[t] || 'i') + ']</span>' +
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
      if (prioridad === 'Alta') return '<span class="badge badge-danger">ALTA</span>';
      if (prioridad === 'Media') return '<span class="badge badge-warning">MEDIA</span>';
      return '<span class="badge badge-neutral">BAJA</span>';
    },

    leakStatusBadge: function (estado) {
      if (estado === 'Atendida') return '<span class="badge badge-eco">ATENDIDA</span>';
      if (estado === 'En proceso') return '<span class="badge badge-primary">EN PROCESO</span>';
      return '<span class="badge badge-danger">PENDIENTE</span>';
    },

    safePhotoSrc: function (src) {
      if (!src) return '';
      const str = String(src).trim();
      if (/^\/api\/fugas\/\d+\/foto$/i.test(str)) return str;
      if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(str)) return str;
      return '';
    },

    initTabs: function (rootId, opts) {
      const root = typeof rootId === 'string' ? document.getElementById(rootId) : rootId;
      if (!root) return null;

      const options = opts || {};
      const buttons = Array.prototype.slice.call(root.querySelectorAll('[data-xp-tab]'));
      const panels = Array.prototype.slice.call(root.querySelectorAll('[data-xp-panel]'));

      function getVisibleButtons() {
        return buttons.filter(function (b) { return !b.classList.contains('hidden'); });
      }

      function activate(tabId, skipHash) {
        const visible = getVisibleButtons();
        if (!visible.length) return '';

        let targetBtn = visible.find(function (b) { return b.getAttribute('data-xp-tab') === tabId; });
        if (!targetBtn) targetBtn = visible[0];
        const activeId = targetBtn.getAttribute('data-xp-tab');

        buttons.forEach(function (b) {
          const isActive = b === targetBtn;
          b.classList.toggle('active', isActive);
          b.setAttribute('aria-selected', isActive ? 'true' : 'false');
          b.setAttribute('tabindex', isActive ? '0' : '-1');
        });

        panels.forEach(function (p) {
          const isActive = p.getAttribute('data-xp-panel') === activeId;
          p.classList.toggle('active', isActive);
          p.hidden = !isActive;
        });

        const statusSec = document.getElementById('xpStatusSection');
        if (statusSec) {
          const label = targetBtn.getAttribute('data-xp-label') || targetBtn.textContent.trim();
          statusSec.textContent = 'Sección activa: ' + label;
        }

        if (!skipHash && global.history && global.history.replaceState) {
          global.history.replaceState(null, '', '#' + activeId);
        }

        const currentFile = (global.location.pathname || '').split('/').pop();
        document.querySelectorAll('.sidebar .nav-link').forEach(function (link) {
          const parts = (link.getAttribute('href') || '').split('#');
          const match = parts[0] === currentFile && (!parts[1] || parts[1] === activeId);
          link.classList.toggle('active', match);
        });

        if (typeof options.onChange === 'function') {
          setTimeout(function () {
            options.onChange(activeId);
          }, 20);
        }
        return activeId;
      }

      buttons.forEach(function (btn) {
        btn.addEventListener('click', function () {
          activate(btn.getAttribute('data-xp-tab'));
        });
        btn.addEventListener('keydown', function (ev) {
          const vis = getVisibleButtons();
          const idx = vis.indexOf(btn);
          if (ev.key === 'ArrowRight') {
            ev.preventDefault();
            const next = vis[(idx + 1) % vis.length];
            next.focus();
            activate(next.getAttribute('data-xp-tab'));
          } else if (ev.key === 'ArrowLeft') {
            ev.preventDefault();
            const prev = vis[(idx - 1 + vis.length) % vis.length];
            prev.focus();
            activate(prev.getAttribute('data-xp-tab'));
          }
        });
      });

      const hashId = (global.location.hash || '').replace(/^#/, '');
      const initial = hashId || options.defaultTab || (getVisibleButtons()[0] && getVisibleButtons()[0].getAttribute('data-xp-tab'));
      activate(initial, !hashId);

      global.addEventListener('hashchange', function () {
        const nextHash = (global.location.hash || '').replace(/^#/, '');
        if (nextHash) activate(nextHash, true);
      });

      return {
        activate: activate,
        getActive: function () {
          const act = buttons.find(function (b) { return b.classList.contains('active'); });
          return act ? act.getAttribute('data-xp-tab') : '';
        }
      };
    }
  };
})(window);
