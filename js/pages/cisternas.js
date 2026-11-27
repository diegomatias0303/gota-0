/* ==========================================================================
   SIMCRA - Controlador de Cisternas y Lecturas de Nivel (RF-03, RF-04, RF-12)
   ========================================================================== */

(function () {
  'use strict';

  let snapshot = null;
  let currentUser = null;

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

  async function refresh() {
    snapshot = await SIMCRA.repo.getAllSnapshot();
    const cisternStates = SIMCRA.metrics.getLatestCisternLevels(snapshot.cisternas, snapshot.lecturas, snapshot.settings);
    const canManage = SIMCRA.auth.can('manageCisterns');

    // Tarjetas de cisternas
    document.getElementById('cisternCardsGrid').innerHTML = cisternStates.map(function (c) {
      const pct = c.nivel !== null ? c.nivel : 0;
      const badgeClass = c.statusClass === 'critical' ? 'badge-danger' : (c.statusClass === 'low' ? 'badge-warning' : 'badge-eco');
      const toggleBtn = canManage
        ? '<button type="button" class="btn btn-outline btn-sm mt-1" data-toggle-cis="' + c.id_cisterna + '">Cambiar estado (' + SIMCRA.ui.esc(c.estado) + ')</button>'
        : '';

      return (
        '<div class="cistern-card">' +
        '  <div class="cistern-tank">' +
        '    <div class="cistern-fill ' + c.statusClass + '" style="height:' + pct + '%;"></div>' +
        '    <div class="cistern-pct">' + (c.nivel !== null ? pct + '%' : 'N/D') + '</div>' +
        '  </div>' +
        '  <div class="cistern-info">' +
        '    <div class="flex items-center justify-between gap-1">' +
        '      <h3>' + SIMCRA.ui.esc(c.nombre) + '</h3>' +
        '      <span class="badge ' + badgeClass + '">' + SIMCRA.ui.esc(c.statusLabel) + '</span>' +
        '    </div>' +
        '    <div class="cistern-meta">' + SIMCRA.ui.esc(c.ubicacion) + '</div>' +
        '    <div class="small fw-700 tabular-nums">' +
               SIMCRA.ui.fmtLiters(c.litrosDisponibles) + ' / ' + SIMCRA.ui.fmtLiters(c.capacidad) +
        '    </div>' +
        '    <div class="xs text-muted mt-1">Última lectura: ' + SIMCRA.ui.fmtDateTime(c.ultimaFecha) + '</div>' +
             toggleBtn +
        '  </div>' +
        '</div>'
      );
    }).join('');

    // Poblar selects
    const lectSelect = document.getElementById('lectCisterna');
    const filterSelect = document.getElementById('filterLectCisterna');
    const prevFilter = filterSelect.value;

    const optsHtml = (snapshot.cisternas || []).map(function (c) {
      return '<option value="' + c.id_cisterna + '">' + SIMCRA.ui.esc(c.nombre) + ' (' + SIMCRA.ui.fmtLiters(c.capacidad) + ')</option>';
    }).join('');
    lectSelect.innerHTML = optsHtml;
    filterSelect.innerHTML = '<option value="">Todas las cisternas</option>' + optsHtml;
    filterSelect.value = prevFilter;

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
      tbody.innerHTML = '<tr><td colspan="6" class="empty-state">No hay lecturas registradas.</td></tr>';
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
        '  <td class="fw-600">' + SIMCRA.ui.esc(cis ? cis.nombre : 'Cisterna #' + l.id_cisterna) + '</td>' +
        '  <td><span class="badge ' + badge + '">' + SIMCRA.ui.esc(l.nivel) + '%</span></td>' +
        '  <td class="tabular-nums">' + SIMCRA.ui.fmtLiters(vol) + '</td>' +
        '  <td>' + SIMCRA.ui.esc(l.usuario) + '</td>' +
        '  <td class="text-secondary">' + SIMCRA.ui.esc(l.observaciones || '—') + '</td>' +
        '</tr>'
      );
    }).join('');
  }

  document.addEventListener('DOMContentLoaded', async function () {
    const ctx = await SIMCRA.layout.mount({
      pageKey: 'cisternas',
      title: 'Cisternas y Niveles',
      subtitle: 'Registro de cisternas, mediciones de nivel y control de disponibilidad'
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

    // Guardar lectura de nivel (RF-04, RF-12)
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
          modulo: 'Cisternas',
          detalle: 'Lectura registrada en cisterna #' + id_cisterna + ' con nivel ' + nivel + '%.'
        });

        document.getElementById('lectObs').value = '';
        await refresh();

        const crit = Number(snapshot.settings.alerta_nivel_critico) || 25;
        if (nivel <= crit) {
          SIMCRA.ui.toast('¡Alerta RF-12! Nivel crítico (' + nivel + '%). Se recomienda solicitar pipa.', 'warning');
        } else {
          SIMCRA.ui.toast('Lectura de nivel guardada correctamente.', 'success');
        }
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
      }
    });

    // Registrar nueva cisterna (RF-03)
    document.getElementById('cisternForm').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      try {
        const nombre = document.getElementById('cisNombre').value.trim();
        const ubicacion = document.getElementById('cisUbicacion').value.trim();
        const capacidad = Number(document.getElementById('cisCapacidad').value);
        const estado = document.getElementById('cisEstado').value;

        await SIMCRA.repo.create('cisternas', {
          nombre: nombre,
          ubicacion: ubicacion,
          capacidad: capacidad,
          estado: estado
        }, {
          modulo: 'Cisternas',
          detalle: 'Nueva cisterna registrada: ' + nombre + ' (' + capacidad + ' L).'
        });

        ev.target.reset();
        await refresh();
        SIMCRA.ui.toast('Cisterna "' + nombre + '" agregada correctamente.', 'success');
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
      }
    });

    // Cambiar estado de cisterna
    document.getElementById('cisternCardsGrid').addEventListener('click', async function (ev) {
      const btn = ev.target.closest('[data-toggle-cis]');
      if (!btn) return;
      const id = Number(btn.getAttribute('data-toggle-cis'));
      const cis = snapshot.cisternas.find(function (c) { return Number(c.id_cisterna) === id; });
      if (!cis) return;
      const nextEstado = cis.estado === 'Activa' ? 'Mantenimiento' : (cis.estado === 'Mantenimiento' ? 'Inactiva' : 'Activa');
      await SIMCRA.repo.update('cisternas', id, { estado: nextEstado }, {
        modulo: 'Cisternas',
        detalle: cis.nombre + ' cambió de estado a ' + nextEstado + '.'
      });
      await refresh();
      SIMCRA.ui.toast('Estado de ' + cis.nombre + ' actualizado a ' + nextEstado + '.', 'info');
    });

    await refresh();
  });
})();
