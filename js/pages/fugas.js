/* ==========================================================================
   Gota-0 - Controlador de Fugas (Reportes Activos SEPARADOS de Historial)
   + Vista Dato/Porcentaje Primero con Expediente Completo al Abrir
   ========================================================================== */

(function () {
  'use strict';

  let snapshot = null;
  let currentUser = null;
  let pendingPhotoDataUrl = '';

  function buildLocalFolio(fugas) {
    const year = new Date().getFullYear();
    const prefix = 'FUG-' + year + '-';
    let maxNum = 0;
    (fugas || []).forEach(function (f) {
      const m = String(f.folio || '').match(/(\d+)$/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    });
    return prefix + String(maxNum + 1).padStart(4, '0');
  }

  function openLeakDetail(f) {
    const safeSrc = SIMCRA.ui.safePhotoSrc(f.fotografia);
    const photoExtra = safeSrc
      ? '<img src="' + SIMCRA.ui.esc(safeSrc) + '" alt="Evidencia fotográfica" style="width:100%;border:2px solid #003c74;">'
      : '';

    SIMCRA.ui.openModal({
      title: 'Expediente ' + f.folio + ' · ' + f.estado,
      bodyHtml: SIMCRA.ui.buildDetailBody(
        [
          { k: 'Folio', v: f.folio },
          { k: 'Estado / Prioridad', v: f.estado + ' · ' + f.prioridad },
          { k: 'Ubicación', v: f.ubicacion },
          { k: 'Tipo de falla', v: f.tipo || 'General' },
          { k: 'Fecha reporte', v: SIMCRA.ui.fmtDateTime(f.fecha_reporte) },
          { k: 'Fecha atención', v: f.fecha_atencion ? SIMCRA.ui.fmtDateTime(f.fecha_atencion) : 'Pendiente' },
          { k: 'Desperdicio est.', v: SIMCRA.ui.fmtLiters(f.litros_desperdiciados_est || 350) },
          { k: 'Reportó', v: f.usuario_reporta || 'Comunidad' }
        ],
        f.descripcion,
        photoExtra
      )
    });
  }

  function renderZones() {
    const zones = SIMCRA.metrics.getLeaksByZone(snapshot.fugas);
    const total = (snapshot.fugas || []).length;
    const pendientes = (snapshot.fugas || []).filter(function (f) { return f.estado !== 'Atendida'; }).length;
    const atendidas = total - pendientes;

    document.getElementById('fugasResumenBadge').textContent = total + ' TOTAL · ' + pendientes + ' ACTIVAS';
    document.getElementById('tabBadgeFugasActivas').textContent = String(pendientes);
    document.getElementById('tabBadgeFugasHist').textContent = String(atendidas);

    const container = document.getElementById('zonesBreakdown');
    if (!zones.length) {
      container.innerHTML = '<div class="empty-state">Sin fugas registradas.</div>';
      return;
    }

    container.innerHTML = zones.slice(0, 8).map(function (z, idx) {
      const sharePct = total > 0 ? Math.round((z.total / total) * 100) : 0;
      const key = 'zone_detail_' + idx;
      const zoneLeaks = (snapshot.fugas || []).filter(function (f) { return f.ubicacion === z.ubicacion; });
      const wasteSum = zoneLeaks.reduce(function (s, f) { return s + (Number(f.litros_desperdiciados_est) || 350); }, 0);
      const listHtml = zoneLeaks.map(function (f) {
        return (
          '<div class="alert-item ' + (f.estado === 'Atendida' ? 'eco' : 'danger') + '">' +
          '  <div>' +
          '    <div class="alert-item-title">' + SIMCRA.ui.esc(f.folio) + ' · ' + SIMCRA.ui.esc(f.estado) + ' (' + SIMCRA.ui.esc(f.prioridad) + ')</div>' +
          '    <div class="alert-item-desc">' + SIMCRA.ui.esc(f.descripcion) + '</div>' +
          '  </div>' +
          '</div>'
        );
      }).join('');

      SIMCRA.ui.registerDetail(key, {
        title: 'Zona · ' + z.ubicacion + ' (' + sharePct + '%)',
        bodyHtml: SIMCRA.ui.buildDetailBody(
          [
            { k: 'Reportes acumulados', v: String(z.total) },
            { k: 'Participación', v: sharePct + '% del total' },
            { k: 'Desperdicio est.', v: SIMCRA.ui.fmtLiters(wasteSum) },
            { k: 'Activas', v: String(zoneLeaks.filter(function (f) { return f.estado !== 'Atendida'; }).length) }
          ],
          '',
          listHtml
        )
      });

      return (
        '<div class="hbar-row" data-detail-key="' + key + '" title="Clic para ver reportes de esta zona">' +
        '  <div class="hbar-head">' +
        '    <span class="fw-700">' + SIMCRA.ui.esc(z.ubicacion) + '</span>' +
        '    <span class="font-mono fw-700 text-primary-color">' + sharePct + '% (' + z.total + ') ▸</span>' +
        '  </div>' +
        '  <div class="hbar-track"><div class="hbar-fill" style="width:' + sharePct + '%;"></div></div>' +
        '</div>'
      );
    }).join('');
  }

  function renderTables() {
    const canUpdate = SIMCRA.auth.can('updateLeakStatus');
    const prioWeight = { Alta: 1, Media: 2, Baja: 3 };
    const statusWeight = { Pendiente: 1, 'En proceso': 2, Atendida: 3 };

    // A) SOLO REPORTES ACTIVOS (Pendiente / En proceso)
    const fActPrio = document.getElementById('filterActPrioridad').value;
    const fActTxt = document.getElementById('filterActTexto').value.trim().toLowerCase();

    const activas = (snapshot.fugas || [])
      .filter(function (f) {
        if (f.estado === 'Atendida') return false;
        if (fActPrio && f.prioridad !== fActPrio) return false;
        if (fActTxt) {
          const hay = (f.folio + ' ' + f.ubicacion + ' ' + f.descripcion).toLowerCase();
          if (hay.indexOf(fActTxt) === -1) return false;
        }
        return true;
      })
      .sort(function (a, b) {
        if (statusWeight[a.estado] !== statusWeight[b.estado]) return statusWeight[a.estado] - statusWeight[b.estado];
        if (prioWeight[a.prioridad] !== prioWeight[b.prioridad]) return prioWeight[a.prioridad] - prioWeight[b.prioridad];
        return String(b.fecha_reporte).localeCompare(String(a.fecha_reporte));
      });

    const actBody = document.getElementById('fugasActivasBody');
    if (!activas.length) {
      actBody.innerHTML = '<tr><td colspan="7" class="empty-state">No hay reportes activos pendientes.</td></tr>';
    } else {
      actBody.innerHTML = activas.map(function (f) {
        const actionHtml = canUpdate
          ? '<select class="form-control" style="min-width:120px;padding:2px 4px;font-size:.82rem;" data-status-fuga="' + f.id_fuga + '">' +
            '  <option value="Pendiente"' + (f.estado === 'Pendiente' ? ' selected' : '') + '>Pendiente</option>' +
            '  <option value="En proceso"' + (f.estado === 'En proceso' ? ' selected' : '') + '>En proceso</option>' +
            '  <option value="Atendida">Atendida</option>' +
            '</select>'
          : '<span class="xs text-muted">Consulta</span>';

        return (
          '<tr class="clickable-row" data-open-fuga="' + f.id_fuga + '">' +
          '  <td class="font-mono fw-700">' + SIMCRA.ui.esc(f.folio) + '</td>' +
          '  <td class="fw-700">' + SIMCRA.ui.esc(f.ubicacion) + '</td>' +
          '  <td class="text-right font-mono text-danger fw-700">' + SIMCRA.ui.fmtLiters(f.litros_desperdiciados_est || 350) + '</td>' +
          '  <td>' + SIMCRA.ui.priorityBadge(f.prioridad) + '</td>' +
          '  <td>' + SIMCRA.ui.leakStatusBadge(f.estado) + '</td>' +
          '  <td class="no-print">' + actionHtml + '</td>' +
          '  <td class="no-print"><button type="button" class="btn btn-outline btn-sm" data-open-fuga="' + f.id_fuga + '">Abrir</button></td>' +
          '</tr>'
        );
      }).join('');
    }

    // B) SOLO HISTORIAL DE FUGAS ATENDIDAS (SEPARADO)
    const fHistPrio = document.getElementById('filterHistPrioridad').value;
    const fHistTxt = document.getElementById('filterHistTexto').value.trim().toLowerCase();

    const historial = (snapshot.fugas || [])
      .filter(function (f) {
        if (f.estado !== 'Atendida') return false;
        if (fHistPrio && f.prioridad !== fHistPrio) return false;
        if (fHistTxt) {
          const hay = (f.folio + ' ' + f.ubicacion + ' ' + f.descripcion).toLowerCase();
          if (hay.indexOf(fHistTxt) === -1) return false;
        }
        return true;
      })
      .sort(function (a, b) { return String(b.fecha_atencion || b.fecha_reporte).localeCompare(String(a.fecha_atencion || a.fecha_reporte)); });

    const histBody = document.getElementById('fugasHistorialBody');
    if (!historial.length) {
      histBody.innerHTML = '<tr><td colspan="6" class="empty-state">Sin fugas atendidas en el historial.</td></tr>';
    } else {
      histBody.innerHTML = historial.map(function (f) {
        return (
          '<tr class="clickable-row" data-open-fuga="' + f.id_fuga + '">' +
          '  <td class="font-mono fw-700">' + SIMCRA.ui.esc(f.folio) + '</td>' +
          '  <td class="fw-700">' + SIMCRA.ui.esc(f.ubicacion) + '</td>' +
          '  <td class="font-mono">' + SIMCRA.ui.fmtDateTime(f.fecha_atencion) + '</td>' +
          '  <td class="text-right font-mono">' + SIMCRA.ui.fmtLiters(f.litros_desperdiciados_est || 350) + '</td>' +
          '  <td>' + SIMCRA.ui.priorityBadge(f.prioridad) + '</td>' +
          '  <td class="no-print"><button type="button" class="btn btn-outline btn-sm" data-open-fuga="' + f.id_fuga + '">Abrir</button></td>' +
          '</tr>'
        );
      }).join('');
    }
  }

  async function refresh(preloadedSnapshot) {
    snapshot = preloadedSnapshot || (await SIMCRA.repo.getAllSnapshot());
    renderZones();
    renderTables();
  }

  document.addEventListener('DOMContentLoaded', async function () {
    const ctx = await SIMCRA.layout.mount({
      pageKey: 'fugas',
      title: 'Reportes e Historial de Fugas',
      subtitle: 'Secciones separadas: Nuevo Reporte, Reportes Activos, Historial de Fugas Atendidas y Zonas Problemáticas.'
    });
    if (!ctx) return;

    currentUser = ctx.user;
    snapshot = ctx.snapshot;

    const canReport = SIMCRA.auth.can('reportLeak');
    if (!canReport) {
      document.getElementById('tabBtnReportarFuga').classList.add('hidden');
    }

    SIMCRA.ui.initTabs('fugasTabs', {
      defaultTab: canReport ? 'reportar' : 'activos'
    });

    document.getElementById('fugaUbicacion').innerHTML = SIMCRA.config.UBICACIONES_CAMPUS.map(function (u) {
      return '<option value="' + SIMCRA.ui.esc(u) + '">' + SIMCRA.ui.esc(u) + '</option>';
    }).join('');
    document.getElementById('fugaTipo').innerHTML = SIMCRA.config.TIPOS_FUGA.map(function (t) {
      return '<option value="' + SIMCRA.ui.esc(t) + '">' + SIMCRA.ui.esc(t) + '</option>';
    }).join('');

    const fotoInput = document.getElementById('fugaFoto');
    const previewImg = document.getElementById('fugaFotoPreview');
    const removeBtn = document.getElementById('btnRemoveFoto');

    fotoInput.addEventListener('change', async function () {
      const file = fotoInput.files && fotoInput.files[0];
      if (!file) return;
      try {
        pendingPhotoDataUrl = await SIMCRA.ui.compressImage(file, 640);
        previewImg.src = pendingPhotoDataUrl;
        previewImg.classList.remove('hidden');
        removeBtn.classList.remove('hidden');
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
      }
    });

    removeBtn.addEventListener('click', function () {
      pendingPhotoDataUrl = '';
      fotoInput.value = '';
      previewImg.src = '';
      previewImg.classList.add('hidden');
      removeBtn.classList.add('hidden');
    });

    document.getElementById('fugaForm').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      try {
        const ubicacion = document.getElementById('fugaUbicacion').value;
        const tipo = document.getElementById('fugaTipo').value;
        const prioridad = document.getElementById('fugaPrioridad').value;
        const descripcion = document.getElementById('fugaDescripcion').value.trim();
        const fecha_reporte = SIMCRA.ui.nowDateTimeISO();
        const localFolio = buildLocalFolio(snapshot.fugas);

        const matchEd = String(ubicacion).match(/Edificio [A-D]/i);
        const edificio = matchEd ? matchEd[0] : 'General';
        const litrosEst = prioridad === 'Alta' ? 900 : (prioridad === 'Media' ? 400 : 150);

        const created = await SIMCRA.repo.create('fugas', {
          folio: localFolio,
          ubicacion: ubicacion,
          edificio: edificio,
          tipo: tipo,
          descripcion: descripcion,
          fotografia: pendingPhotoDataUrl,
          fecha_reporte: fecha_reporte,
          prioridad: prioridad,
          estado: 'Pendiente',
          fecha_atencion: '',
          litros_desperdiciados_est: litrosEst,
          usuario_reporta: currentUser.nombre
        }, {
          modulo: 'Fugas',
          detalle: function (rec) {
            return 'Nuevo reporte ' + (rec && rec.folio ? rec.folio : localFolio) + ' en ' + ubicacion + ' (' + prioridad + ').';
          }
        });

        const finalFolio = (created && created.folio) || localFolio;
        document.getElementById('folioNumber').textContent = finalFolio;
        document.getElementById('folioDetails').textContent = ubicacion + ' · ' + SIMCRA.ui.fmtDateTime(fecha_reporte);
        document.getElementById('folioBanner').classList.remove('hidden');

        document.getElementById('fugaDescripcion').value = '';
        pendingPhotoDataUrl = '';
        fotoInput.value = '';
        previewImg.classList.add('hidden');
        removeBtn.classList.add('hidden');

        await refresh();
        SIMCRA.ui.toast('Reporte ' + finalFolio + ' creado.', 'success');
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
      }
    });

    // Cambio de estado en Reportes Activos (al marcar Atendida se mueve automáticamente al Historial)
    document.getElementById('fugasActivasBody').addEventListener('change', async function (ev) {
      const sel = ev.target.closest('[data-status-fuga]');
      if (!sel) return;
      try {
        const id = Number(sel.getAttribute('data-status-fuga'));
        const newStatus = sel.value;
        const patch = {
          estado: newStatus,
          fecha_atencion: newStatus === 'Atendida' ? SIMCRA.ui.nowDateTimeISO() : ''
        };
        const fuga = snapshot.fugas.find(function (f) { return Number(f.id_fuga) === id; });
        await SIMCRA.repo.update('fugas', id, patch, {
          modulo: 'Fugas',
          detalle: (fuga ? fuga.folio : 'Fuga #' + id) + ' cambió a estado ' + newStatus + '.'
        });
        await refresh();
        SIMCRA.ui.toast(
          newStatus === 'Atendida'
            ? 'Fuga marcada como Atendida y movida al Historial.'
            : 'Estado actualizado a "' + newStatus + '".',
          'success'
        );
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
        renderTables();
      }
    });

    function handleOpenFuga(ev) {
      if (ev.target.closest('select')) return;
      const el = ev.target.closest('[data-open-fuga]');
      if (!el) return;
      const id = Number(el.getAttribute('data-open-fuga'));
      const f = (snapshot.fugas || []).find(function (x) { return Number(x.id_fuga) === id; });
      if (f) openLeakDetail(f);
    }

    document.getElementById('fugasActivasBody').addEventListener('click', handleOpenFuga);
    document.getElementById('fugasHistorialBody').addEventListener('click', handleOpenFuga);

    document.getElementById('filterActPrioridad').addEventListener('change', renderTables);
    document.getElementById('filterActTexto').addEventListener('input', renderTables);
    document.getElementById('filterHistPrioridad').addEventListener('change', renderTables);
    document.getElementById('filterHistTexto').addEventListener('input', renderTables);

    document.getElementById('btnExportFugasCsv').addEventListener('click', function () {
      const headers = ['Folio', 'Fecha Reporte', 'Ubicación', 'Tipo', 'Descripción', 'Prioridad', 'Estado', 'Fecha Atención', 'Reportó'];
      const rows = (snapshot.fugas || []).map(function (f) {
        return [f.folio, f.fecha_reporte, f.ubicacion, f.tipo, f.descripcion, f.prioridad, f.estado, f.fecha_atencion, f.usuario_reporta];
      });
      SIMCRA.ui.exportCSV('Gota-0_Fugas.csv', headers, rows);
      SIMCRA.ui.toast('Archivo CSV descargado.', 'success');
    });

    await refresh(ctx.snapshot);
  });
})();
