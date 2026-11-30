/* ==========================================================================
   Gota-0 - Controlador de Cisternas (50k/35k) y Tinacos (8 x 1,200 L)
   RF-03, RF-04, RF-12, HU-02
   ========================================================================== */

(function () {
  'use strict';

  let snapshot = null;
  let currentUser = null;
  let activeTab = 'todos';

  function updateLitrosPreview() {
    const cisId = Number(document.getElementById('lectCisterna').value);
    const pct = Number(document.getElementById('lectNivel').value) || 0;
    const cis = (snapshot.cisternas || []).find(function (c) { return Number(c.id_cisterna) === cisId; });
    const preview = document.getElementById('lectLitrosPreview');
    document.getElementById('lectNivelLabel').textContent = pct + '%';
    if (cis) {
      const litros = Math.round((Number(cis.capacidad) * pct) / 100);
      preview.textContent = 'Equivalente estimado: ' + SIMCRA.ui.fmtLiters(litros) + ' de ' + SIMCRA.ui.fmtLiters(cis.capacidad);
    } else {
      preview.textContent = 'Equivalente estimado: —';
    }
  }

  function applyTabVisibility() {
    const secCis = document.getElementById('sectionCisternas');
    const secTin = document.getElementById('sectionTinacos');
    secCis.classList.toggle('hidden', activeTab === 'Tinaco');
    secTin.classList.toggle('hidden', activeTab === 'Cisterna');
  }

  async function refresh() {
    snapshot = await SIMCRA.repo.getAllSnapshot();
    const hydro = SIMCRA.metrics.getHydraulicSummary(snapshot);
    const canManage = SIMCRA.auth.can('manageCisterns');
    const enAlerta = hydro.all.filter(function (d) { return d.statusClass === 'critical' || d.statusClass === 'low'; }).length;

    // 1. KPIs de almacenamiento
    document.getElementById('storageKpiGrid').innerHTML =
      '<article class="kpi-card navy">' +
      '  <div class="kpi-top"><span class="kpi-label">Capacidad Total Plantel</span><span class="kpi-icon">🏫</span></div>' +
      '  <div class="kpi-value">' + SIMCRA.ui.fmtLiters(hydro.capTotal) + '</div>' +
      '  <div class="kpi-foot">' + hydro.cisternas.length + ' cisternas + ' + hydro.tinacos.length + ' tinacos (' + hydro.pctTotal + '% lleno)</div>' +
      '</article>' +
      '<article class="kpi-card">' +
      '  <div class="kpi-top"><span class="kpi-label">Cisternas (50k + 35k)</span><span class="kpi-icon">💧</span></div>' +
      '  <div class="kpi-value">' + SIMCRA.ui.fmtLiters(hydro.dispCisternas) + '</div>' +
      '  <div class="kpi-foot">De ' + SIMCRA.ui.fmtLiters(hydro.capCisternas) + ' instalados</div>' +
      '</article>' +
      '<article class="kpi-card eco">' +
      '  <div class="kpi-top"><span class="kpi-label">8 Tinacos en 4 Edificios</span><span class="kpi-icon">🛢️</span></div>' +
      '  <div class="kpi-value">' + SIMCRA.ui.fmtLiters(hydro.dispTinacos) + '</div>' +
      '  <div class="kpi-foot">De ' + SIMCRA.ui.fmtLiters(hydro.capTinacos) + ' (1,200 L c/u)</div>' +
      '</article>' +
      '<article class="kpi-card ' + (enAlerta > 0 ? 'danger' : 'eco') + '">' +
      '  <div class="kpi-top"><span class="kpi-label">Depósitos en Alerta</span><span class="kpi-icon">⚠️</span></div>' +
      '  <div class="kpi-value">' + enAlerta + '</div>' +
      '  <div class="kpi-foot">Umbral crítico ≤ ' + snapshot.settings.alerta_nivel_critico + '% · Preventivo ≤ ' + snapshot.settings.alerta_nivel_preventivo + '%</div>' +
      '</article>';

    document.getElementById('badgeCapCisternas').textContent =
      hydro.cisternas.length + ' cisternas · ' + SIMCRA.ui.fmtLiters(hydro.capCisternas);
    document.getElementById('badgeCapTinacos').textContent =
      hydro.tinacos.length + ' tinacos · ' + SIMCRA.ui.fmtLiters(hydro.capTinacos);

    // 2. Tarjetas de Cisternas (50,000 L y 35,000 L)
    document.getElementById('cisternCardsGrid').innerHTML = hydro.cisternas.map(function (c) {
      const pct = c.nivel !== null ? c.nivel : 0;
      const badgeClass = c.statusClass === 'critical' ? 'badge-danger' : (c.statusClass === 'low' ? 'badge-warning' : 'badge-eco');
      const toggleBtn = canManage
        ? '<button type="button" class="btn btn-outline btn-sm mt-1" data-toggle-cis="' + c.id_cisterna + '">Estado: ' + SIMCRA.ui.esc(c.estado) + '</button>'
        : '';

      return (
        '<div class="cistern-card">' +
        '  <div class="cistern-tank">' +
        '    <div class="cistern-fill ' + c.statusClass + '" style="height:' + pct + '%;"></div>' +
        '    <div class="cistern-pct">' + (c.nivel !== null ? pct + '%' : 'N/D') + '</div>' +
        '  </div>' +
        '  <div class="cistern-info">' +
        '    <div class="flex items-center justify-between gap-1 flex-wrap">' +
        '      <h3>' + SIMCRA.ui.esc(c.nombre) + '</h3>' +
        '      <span class="badge ' + badgeClass + '">' + SIMCRA.ui.esc(c.statusLabel) + '</span>' +
        '    </div>' +
        '    <div class="cistern-meta">' + SIMCRA.ui.esc(c.ubicacion) + '</div>' +
        '    <div class="fw-700 tabular-nums">' + SIMCRA.ui.fmtLiters(c.litrosDisponibles) + ' / ' + SIMCRA.ui.fmtLiters(c.capacidad) + '</div>' +
        '    <div class="xs text-muted mt-1">Última lectura: ' + SIMCRA.ui.fmtDateTime(c.ultimaFecha) + '</div>' +
             toggleBtn +
        '  </div>' +
        '</div>'
      );
    }).join('');

    // 3. Tarjetas de los 8 Tinacos agrupados por los 4 Edificios
    document.getElementById('tinacosByBuildingGrid').innerHTML = hydro.edificios.map(function (ed) {
      const tCards = ed.tinacos.map(function (t) {
        const pct = t.nivel !== null ? t.nivel : 0;
        const badgeClass = t.statusClass === 'critical' ? 'badge-danger' : (t.statusClass === 'low' ? 'badge-warning' : 'badge-eco');
        return (
          '<div class="cistern-card" style="padding:.8rem;gap:.75rem;">' +
          '  <div class="cistern-tank" style="width:56px;height:78px;">' +
          '    <div class="cistern-fill ' + t.statusClass + '" style="height:' + pct + '%;"></div>' +
          '    <div class="cistern-pct" style="font-size:.82rem;">' + pct + '%</div>' +
          '  </div>' +
          '  <div class="cistern-info">' +
          '    <div class="flex items-center justify-between gap-1 flex-wrap">' +
          '      <strong class="small">' + SIMCRA.ui.esc(t.nombre) + '</strong>' +
          '      <span class="badge ' + badgeClass + '">' + SIMCRA.ui.esc(t.statusLabel) + '</span>' +
          '    </div>' +
          '    <div class="xs text-muted mt-1">' + SIMCRA.ui.esc(t.ubicacion) + '</div>' +
          '    <div class="small fw-700 tabular-nums mt-1">' + SIMCRA.ui.fmtLiters(t.litrosDisponibles) + ' / ' + SIMCRA.ui.fmtLiters(t.capacidad) + '</div>' +
          '  </div>' +
          '</div>'
        );
      }).join('');

      return (
        '<div class="tip-card" style="background:var(--bg-surface);">' +
        '  <div class="flex items-center justify-between gap-1 mb-1">' +
        '    <h3 class="mb-0">🏫 ' + SIMCRA.ui.esc(ed.nombre) + '</h3>' +
        '    <span class="badge badge-primary">' + SIMCRA.ui.fmtLiters(ed.disponible) + ' / ' + SIMCRA.ui.fmtLiters(ed.capacidad) + ' (' + ed.porcentaje + '%)</span>' +
        '  </div>' +
        '  <div class="xs text-muted mb-1">Abastecido por: <strong>' + SIMCRA.ui.esc(ed.cisternaOrigen) + '</strong></div>' +
        '  <div class="grid grid-2" style="gap:.65rem;">' + tCards + '</div>' +
        '</div>'
      );
    }).join('');

    // 4. Poblar selects de depósitos
    const lectSelect = document.getElementById('lectCisterna');
    const filterSelect = document.getElementById('filterLectCisterna');
    const prevFilter = filterSelect.value;

    const optsHtml = (snapshot.cisternas || []).map(function (c) {
      const prefix = (c.tipo === 'Tinaco' ? '[' + (c.edificio || 'Tinaco') + '] ' : '[Cisterna] ');
      return '<option value="' + c.id_cisterna + '">' + SIMCRA.ui.esc(prefix + c.nombre) + ' (' + SIMCRA.ui.fmtLiters(c.capacidad) + ')</option>';
    }).join('');
    lectSelect.innerHTML = optsHtml;
    filterSelect.innerHTML = '<option value="">Todos los depósitos</option>' + optsHtml;
    filterSelect.value = prevFilter;

    applyTabVisibility();
    updateLitrosPreview();
    renderReadingsTable();
  }

  function renderReadingsTable() {
    const filterCis = document.getElementById('filterLectCisterna').value;
    const cisMap = {};
    (snapshot.cisternas || []).forEach(function (c) { cisMap[c.id_cisterna] = c; });

    const rows = (snapshot.lecturas || [])
      .filter(function (l) { return !filterCis || String(l.id_cisterna) === filterCis; })
      .sort(function (a, b) { return String(b.fecha).localeCompare(String(a.fecha)); });

    const tbody = document.getElementById('readingsTableBody');
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty-state">No hay lecturas registradas.</td></tr>';
      return;
    }

    const crit = Number(snapshot.settings.alerta_nivel_critico) || 25;
    const prev = Number(snapshot.settings.alerta_nivel_preventivo) || 35;

    tbody.innerHTML = rows.map(function (l) {
      const cis = cisMap[l.id_cisterna];
      const cap = cis ? Number(cis.capacidad) : 0;
      const vol = Math.round((cap * Number(l.nivel)) / 100);
      const badge = Number(l.nivel) <= crit ? 'badge-danger' : (Number(l.nivel) <= prev ? 'badge-warning' : 'badge-eco');

      return (
        '<tr>' +
        '  <td class="tabular-nums">' + SIMCRA.ui.fmtDateTime(l.fecha) + '</td>' +
        '  <td class="fw-600">' + SIMCRA.ui.esc(cis ? cis.nombre : 'Depósito #' + l.id_cisterna) + '</td>' +
        '  <td class="small text-secondary">' + SIMCRA.ui.esc(cis ? ((cis.tipo || 'Cisterna') + ' · ' + (cis.edificio || 'General')) : '—') + '</td>' +
        '  <td><span class="badge ' + badge + '">' + SIMCRA.ui.esc(l.nivel) + '%</span></td>' +
        '  <td class="tabular-nums">' + SIMCRA.ui.fmtLiters(vol) + '</td>' +
        '  <td>' + SIMCRA.ui.esc(l.usuario) + '</td>' +
        '  <td class="text-secondary small">' + SIMCRA.ui.esc(l.observaciones || '—') + '</td>' +
        '</tr>'
      );
    }).join('');
  }

  document.addEventListener('DOMContentLoaded', async function () {
    const ctx = await SIMCRA.layout.mount({
      pageKey: 'cisternas',
      title: 'Cisternas y Tinacos',
      subtitle: '2 cisternas (50,000 L y 35,000 L) y 8 tinacos de 1,200 L en 4 edificios'
    });
    if (!ctx) return;

    currentUser = ctx.user;
    snapshot = ctx.snapshot;

    if (!SIMCRA.auth.can('recordReadings')) {
      document.getElementById('cardReadingForm').classList.add('hidden');
    }
    if (!SIMCRA.auth.can('manageCisterns')) {
      document.getElementById('cardCisternForm').classList.add('hidden');
    }
    if (!SIMCRA.auth.can('recordReadings') && !SIMCRA.auth.can('manageCisterns')) {
      document.getElementById('cisternFormsSection').classList.add('hidden');
    }

    document.getElementById('lectFecha').value = SIMCRA.ui.nowDateTimeISO();

    document.getElementById('depositFilterTabs').addEventListener('click', function (ev) {
      const btn = ev.target.closest('[data-dep-tab]');
      if (!btn) return;
      activeTab = btn.getAttribute('data-dep-tab');
      document.querySelectorAll('#depositFilterTabs .tab-pill').forEach(function (el) {
        el.classList.toggle('active', el === btn);
      });
      applyTabVisibility();
    });

    const rangeEl = document.getElementById('lectNivelRange');
    const numEl = document.getElementById('lectNivel');
    rangeEl.addEventListener('input', function () {
      numEl.value = rangeEl.value;
      updateLitrosPreview();
    });
    numEl.addEventListener('input', function () {
      const v = Math.max(0, Math.min(100, Number(numEl.value) || 0));
      rangeEl.value = v;
      updateLitrosPreview();
    });
    document.getElementById('lectCisterna').addEventListener('change', updateLitrosPreview);
    document.getElementById('filterLectCisterna').addEventListener('change', renderReadingsTable);

    // Guardar lectura de nivel
    document.getElementById('readingForm').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      try {
        const id_cisterna = Number(document.getElementById('lectCisterna').value);
        const nivel = Number(document.getElementById('lectNivel').value);
        const fecha = document.getElementById('lectFecha').value;
        const observaciones = document.getElementById('lectObs').value.trim();

        await SIMCRA.repo.create('lecturas', {
          id_cisterna: id_cisterna,
          fecha: fecha,
          nivel: nivel,
          usuario: currentUser.nombre,
          observaciones: observaciones
        }, {
          modulo: 'Cisternas y Tinacos',
          detalle: 'Lectura registrada en depósito #' + id_cisterna + ' con nivel ' + nivel + '%.'
        });

        document.getElementById('lectObs').value = '';
        await refresh();

        const crit = Number(snapshot.settings.alerta_nivel_critico) || 25;
        if (nivel <= crit) {
          SIMCRA.ui.toast('¡Alerta RF-12! Nivel crítico (' + nivel + '%). Se recomienda revisión/pipa.', 'warning');
        } else {
          SIMCRA.ui.toast('Lectura de nivel guardada correctamente.', 'success');
        }
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
      }
    });

    // Registrar nuevo depósito (cisterna o tinaco)
    document.getElementById('cisternForm').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      try {
        const tipo = document.getElementById('cisTipo').value;
        const edificio = document.getElementById('cisEdificio').value;
        const nombre = document.getElementById('cisNombre').value.trim();
        const ubicacion = document.getElementById('cisUbicacion').value.trim();
        const capacidad = Number(document.getElementById('cisCapacidad').value);
        const estado = document.getElementById('cisEstado').value;

        await SIMCRA.repo.create('cisternas', {
          nombre: nombre,
          tipo: tipo,
          edificio: edificio,
          ubicacion: ubicacion,
          capacidad: capacidad,
          estado: estado
        }, {
          modulo: 'Cisternas y Tinacos',
          detalle: 'Nuevo depósito (' + tipo + '): ' + nombre + ' (' + capacidad + ' L).'
        });

        ev.target.reset();
        await refresh();
        SIMCRA.ui.toast('Depósito "' + nombre + '" agregado correctamente.', 'success');
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
      }
    });

    document.getElementById('cisternCardsGrid').addEventListener('click', async function (ev) {
      const btn = ev.target.closest('[data-toggle-cis]');
      if (!btn) return;
      const id = Number(btn.getAttribute('data-toggle-cis'));
      const cis = snapshot.cisternas.find(function (c) { return Number(c.id_cisterna) === id; });
      if (!cis) return;
      const nextEstado = cis.estado === 'Activa' ? 'Mantenimiento' : (cis.estado === 'Mantenimiento' ? 'Inactiva' : 'Activa');
      await SIMCRA.repo.update('cisternas', id, { estado: nextEstado }, {
        modulo: 'Cisternas y Tinacos',
        detalle: cis.nombre + ' cambió de estado a ' + nextEstado + '.'
      });
      await refresh();
      SIMCRA.ui.toast('Estado de ' + cis.nombre + ' actualizado a ' + nextEstado + '.', 'info');
    });

    await refresh();
  });
})();
