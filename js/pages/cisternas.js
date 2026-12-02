/* ==========================================================================
   Gota-0 - Controlador de Cisternas (50k/35k) y Tinacos (8 x 1,200 L)
   Secciones Separadas + Vista Porcentaje Primero (Clic = Detalle completo)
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
      preview.textContent = SIMCRA.ui.fmtLiters(litros) + ' / ' + SIMCRA.ui.fmtLiters(cis.capacidad);
    } else {
      preview.textContent = '—';
    }
  }

  function openDepositDetail(dep) {
    const canManage = SIMCRA.auth.can('manageCisterns');
    const pct = dep.nivel !== null ? dep.nivel : 0;
    const toggleBtn = canManage
      ? '<button type="button" class="btn btn-primary" id="modalToggleDepState">Cambiar estado (' + SIMCRA.ui.esc(dep.estado) + ')</button>'
      : '';

    SIMCRA.ui.openModal({
      title: (dep.tipo || 'Cisterna') + ' · ' + dep.nombre,
      bodyHtml: SIMCRA.ui.buildDetailBody(
        [
          { k: 'Nivel actual', v: dep.nivel !== null ? pct + '% (' + dep.statusLabel + ')' : 'Sin lecturas' },
          { k: 'Volumen disponible', v: SIMCRA.ui.fmtLiters(dep.litrosDisponibles) + ' / ' + SIMCRA.ui.fmtLiters(dep.capacidad) },
          { k: 'Tipo / Edificio', v: (dep.tipo || 'Cisterna') + ' · ' + (dep.edificio || 'General') },
          { k: 'Estado operativo', v: dep.estado || 'Activa' },
          { k: 'Última lectura', v: SIMCRA.ui.fmtDateTime(dep.ultimaFecha) },
          { k: 'Registró', v: dep.ultimoUsuario || '—' }
        ],
        'Ubicación exacta: ' + dep.ubicacion
      ),
      footerHtml: toggleBtn + '<button type="button" class="btn btn-outline" id="simcraModalOk">Cerrar</button>'
    });

    const btn = document.getElementById('modalToggleDepState');
    if (btn) {
      btn.addEventListener('click', async function () {
        try {
          const nextEstado = dep.estado === 'Activa' ? 'Mantenimiento' : (dep.estado === 'Mantenimiento' ? 'Inactiva' : 'Activa');
          await SIMCRA.repo.update('cisternas', dep.id_cisterna, { estado: nextEstado }, {
            modulo: 'Cisternas y Tinacos',
            detalle: dep.nombre + ' cambió de estado a ' + nextEstado + '.'
          });
          SIMCRA.ui.closeModal();
          await refresh();
          SIMCRA.ui.toast('Estado de ' + dep.nombre + ' actualizado a ' + nextEstado + '.', 'info');
        } catch (err) {
          SIMCRA.ui.toast(err.message, 'error');
        }
      });
    }
  }

  async function refresh(preloadedSnapshot) {
    snapshot = preloadedSnapshot || (await SIMCRA.repo.getAllSnapshot());
    const hydro = SIMCRA.metrics.getHydraulicSummary(snapshot);
    const enAlerta = hydro.all.filter(function (d) { return d.statusClass === 'critical' || d.statusClass === 'low'; }).length;

    document.getElementById('tabBadgeCisternas').textContent = String(hydro.cisternas.length);
    document.getElementById('tabBadgeTinacos').textContent = String(hydro.tinacos.length);
    const badgeLect = document.getElementById('tabBadgeLecturas');
    if (badgeLect) badgeLect.textContent = String((snapshot.lecturas || []).length);

    // 1. Resumen (SOLO DATOS / %)
    const cisPct = hydro.capCisternas > 0 ? Math.round((hydro.dispCisternas / hydro.capCisternas) * 100) : 0;
    const tinPct = hydro.capTinacos > 0 ? Math.round((hydro.dispTinacos / hydro.capTinacos) * 100) : 0;

    document.getElementById('storageKpiGrid').innerHTML = [
      SIMCRA.ui.renderDataTile({
        key: 'cis_kpi_total',
        tone: 'navy',
        label: 'Nivel Global',
        value: hydro.pctTotal + '%',
        progressPct: hydro.pctTotal,
        modalTitle: 'Capacidad Total del Plantel',
        kv: [
          { k: 'Disponible', v: SIMCRA.ui.fmtLiters(hydro.dispTotal) },
          { k: 'Capacidad instalada', v: SIMCRA.ui.fmtLiters(hydro.capTotal) },
          { k: 'Cisternas', v: String(hydro.cisternas.length) },
          { k: 'Tinacos', v: String(hydro.tinacos.length) }
        ],
        description: 'Resumen consolidado de toda la red de almacenamiento hidráulico del CBTis No. 166.'
      }),
      SIMCRA.ui.renderDataTile({
        key: 'cis_kpi_cisternas',
        label: 'Cisternas',
        value: cisPct + '%',
        progressPct: cisPct,
        modalTitle: 'Almacenamiento en Cisternas Subterráneas',
        kv: [
          { k: 'Porcentaje', v: cisPct + '%' },
          { k: 'Disponible', v: SIMCRA.ui.fmtLiters(hydro.dispCisternas) },
          { k: 'Capacidad', v: SIMCRA.ui.fmtLiters(hydro.capCisternas) },
          { k: 'Unidades', v: String(hydro.cisternas.length) }
        ],
        description: 'Cisterna Principal (50,000 L) y Cisterna Secundaria (35,000 L).'
      }),
      SIMCRA.ui.renderDataTile({
        key: 'cis_kpi_tinacos',
        tone: 'eco',
        label: 'Tinacos',
        value: tinPct + '%',
        progressPct: tinPct,
        modalTitle: 'Almacenamiento en Tinacos de Azotea',
        kv: [
          { k: 'Porcentaje', v: tinPct + '%' },
          { k: 'Disponible', v: SIMCRA.ui.fmtLiters(hydro.dispTinacos) },
          { k: 'Capacidad', v: SIMCRA.ui.fmtLiters(hydro.capTinacos) },
          { k: 'Unidades', v: String(hydro.tinacos.length) }
        ],
        description: '8 tinacos de 1,200 L distribuidos en pares sobre los Edificios A, B, C y D.'
      }),
      SIMCRA.ui.renderDataTile({
        key: 'cis_kpi_alerts',
        tone: enAlerta > 0 ? 'danger' : 'eco',
        label: 'En Alerta',
        value: String(enAlerta),
        modalTitle: 'Depósitos en Nivel Crítico o Preventivo (RF-12)',
        kv: [
          { k: 'Depósitos en alerta', v: String(enAlerta) },
          { k: 'Umbral crítico', v: '≤ ' + snapshot.settings.alerta_nivel_critico + '%' },
          { k: 'Umbral preventivo', v: '≤ ' + snapshot.settings.alerta_nivel_preventivo + '%' },
          { k: 'Total monitoreados', v: String(hydro.all.length) }
        ],
        description: 'Cantidad de depósitos por debajo de los umbrales institucionales configurados.'
      })
    ].join('');

    document.getElementById('badgeCapCisternas').textContent = SIMCRA.ui.fmtLiters(hydro.capCisternas);
    document.getElementById('badgeCapTinacos').textContent = SIMCRA.ui.fmtLiters(hydro.capTinacos);

    // 2. Cisternas (SOLO % + TANQUE + NOMBRE; CLIC = DETALLE COMPLETO)
    document.getElementById('cisternCardsGrid').innerHTML = hydro.cisternas.map(function (c) {
      const pct = c.nivel !== null ? c.nivel : 0;
      const badgeClass = c.statusClass === 'critical' ? 'badge-danger' : (c.statusClass === 'low' ? 'badge-warning' : 'badge-eco');
      return (
        '<button type="button" class="cistern-card" data-open-dep="' + c.id_cisterna + '">' +
        '  <div class="cistern-tank">' +
        '    <div class="cistern-fill ' + c.statusClass + '" style="height:' + pct + '%;"></div>' +
        '    <div class="cistern-pct">' + (c.nivel !== null ? pct + '%' : 'N/D') + '</div>' +
        '  </div>' +
        '  <div class="cistern-short-name">' + SIMCRA.ui.esc(c.nombre) + '</div>' +
        '  <span class="badge ' + badgeClass + '">' + SIMCRA.ui.esc(c.statusLabel) + '</span>' +
        '  <span class="xs fw-700 text-primary-color">▸ Abrir detalle</span>' +
        '</button>'
      );
    }).join('');

    // 3. Tinacos por Edificio (SOLO % + CÓDIGO; CLIC = DETALLE COMPLETO)
    document.getElementById('tinacosByBuildingGrid').innerHTML = hydro.edificios.map(function (ed) {
      const tCards = ed.tinacos.map(function (t) {
        const pct = t.nivel !== null ? t.nivel : 0;
        const shortName = String(t.nombre || '').replace(/^Tinaco\s+/i, '');
        return (
          '<button type="button" class="tinaco-unit" data-open-dep="' + t.id_cisterna + '">' +
          '  <div class="tinaco-cylinder">' +
          '    <div class="tinaco-fill ' + t.statusClass + '" style="height:' + pct + '%;"></div>' +
          '    <div class="tinaco-pct">' + pct + '%</div>' +
          '  </div>' +
          '  <div class="tinaco-name">' + SIMCRA.ui.esc(shortName) + '</div>' +
          '</button>'
        );
      }).join('');

      return (
        '<article class="building-card">' +
        '  <div class="building-head">' +
        '    <span class="building-name">' + SIMCRA.ui.esc(ed.nombre) + '</span>' +
        '    <span class="badge badge-primary">' + ed.porcentaje + '%</span>' +
        '  </div>' +
        '  <div class="tinacos-pair">' + (tCards || '<div class="xs text-muted">—</div>') + '</div>' +
        '</article>'
      );
    }).join('');

    // 4. Selects
    const lectSelect = document.getElementById('lectCisterna');
    const filterSelect = document.getElementById('filterLectCisterna');
    const prevFilter = filterSelect.value;

    const optsHtml = (snapshot.cisternas || []).map(function (c) {
      const prefix = (c.tipo === 'Tinaco' ? '[' + (c.edificio || 'Tinaco') + '] ' : '[Cisterna] ');
      return '<option value="' + c.id_cisterna + '">' + SIMCRA.ui.esc(prefix + c.nombre) + '</option>';
    }).join('');
    lectSelect.innerHTML = optsHtml;
    filterSelect.innerHTML = '<option value="">Todos los depósitos</option>' + optsHtml;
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
      tbody.innerHTML = '<tr><td colspan="5" class="empty-state">No hay lecturas registradas.</td></tr>';
      return;
    }

    const crit = Number(snapshot.settings.alerta_nivel_critico) || 25;
    const prev = Number(snapshot.settings.alerta_nivel_preventivo) || 35;

    tbody.innerHTML = rows.map(function (l) {
      const cis = cisMap[l.id_cisterna];
      const cap = cis ? Number(cis.capacidad) : 0;
      const vol = Math.round((cap * Number(l.nivel)) / 100);
      const badge = Number(l.nivel) <= crit ? 'badge-danger' : (Number(l.nivel) <= prev ? 'badge-warning' : 'badge-eco');
      const key = 'lect_row_' + l.id_lectura;

      SIMCRA.ui.registerDetail(key, {
        title: 'Lectura #' + l.id_lectura + ' · ' + (cis ? cis.nombre : 'Depósito'),
        bodyHtml: SIMCRA.ui.buildDetailBody(
          [
            { k: 'Depósito', v: cis ? cis.nombre : '#' + l.id_cisterna },
            { k: 'Tipo / Edificio', v: cis ? ((cis.tipo || 'Cisterna') + ' · ' + (cis.edificio || 'General')) : '—' },
            { k: 'Fecha y hora', v: SIMCRA.ui.fmtDateTime(l.fecha) },
            { k: 'Nivel medido', v: l.nivel + '%' },
            { k: 'Volumen estimado', v: SIMCRA.ui.fmtLiters(vol) },
            { k: 'Registró', v: l.usuario || '—' }
          ],
          l.observaciones || 'Sin observaciones adicionales registradas.'
        )
      });

      return (
        '<tr class="clickable-row" data-detail-key="' + key + '">' +
        '  <td class="font-mono">' + SIMCRA.ui.fmtDateTime(l.fecha) + '</td>' +
        '  <td class="fw-700">' + SIMCRA.ui.esc(cis ? cis.nombre : '#' + l.id_cisterna) + '</td>' +
        '  <td><span class="badge ' + badge + '">' + SIMCRA.ui.esc(l.nivel) + '%</span></td>' +
        '  <td class="text-right font-mono">' + SIMCRA.ui.fmtLiters(vol) + '</td>' +
        '  <td class="no-print"><button type="button" class="btn btn-outline btn-sm" data-detail-key="' + key + '">Abrir</button></td>' +
        '</tr>'
      );
    }).join('');
  }

  document.addEventListener('DOMContentLoaded', async function () {
    const ctx = await SIMCRA.layout.mount({
      pageKey: 'cisternas',
      title: 'Cisternas y Tinacos',
      subtitle: 'Secciones separadas para resumen, cisternas, tinacos, captura de lecturas, alta de depósitos e historial.'
    });
    if (!ctx) return;

    currentUser = ctx.user;
    snapshot = ctx.snapshot;

    if (!SIMCRA.auth.can('recordReadings')) {
      document.getElementById('tabBtnLectura').classList.add('hidden');
    }
    if (!SIMCRA.auth.can('manageCisterns')) {
      document.getElementById('tabBtnNuevoDep').classList.add('hidden');
    }

    SIMCRA.ui.initTabs('cisternasTabs', { defaultTab: 'resumen' });

    document.getElementById('lectFecha').value = SIMCRA.ui.nowDateTimeISO();
    const rangeEl = document.getElementById('lectNivelRange');
    const numEl = document.getElementById('lectNivel');
    rangeEl.addEventListener('input', function () { numEl.value = rangeEl.value; updateLitrosPreview(); });
    numEl.addEventListener('input', function () {
      const v = Math.max(0, Math.min(100, Number(numEl.value) || 0));
      rangeEl.value = v;
      updateLitrosPreview();
    });
    document.getElementById('lectCisterna').addEventListener('change', updateLitrosPreview);
    document.getElementById('filterLectCisterna').addEventListener('change', renderReadingsTable);

    // Clic en cualquier cisterna o tinaco para abrir expediente
    function handleDepClick(ev) {
      const btn = ev.target.closest('[data-open-dep]');
      if (!btn) return;
      const id = Number(btn.getAttribute('data-open-dep'));
      const hydro = SIMCRA.metrics.getHydraulicSummary(snapshot);
      const dep = hydro.all.find(function (d) { return Number(d.id_cisterna) === id; });
      if (dep) openDepositDetail(dep);
    }
    document.getElementById('cisternCardsGrid').addEventListener('click', handleDepClick);
    document.getElementById('tinacosByBuildingGrid').addEventListener('click', handleDepClick);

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
          SIMCRA.ui.toast('¡Alerta RF-12! Nivel crítico (' + nivel + '%).', 'warning');
        } else {
          SIMCRA.ui.toast('Lectura guardada correctamente.', 'success');
        }
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
      }
    });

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
        SIMCRA.ui.toast('Depósito "' + nombre + '" agregado.', 'success');
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
      }
    });

    await refresh(ctx.snapshot);
  });
})();
