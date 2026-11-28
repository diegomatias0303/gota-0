/* ==========================================================================
   SIMCRA - Controlador de Reporte y Seguimiento de Fugas (Pantalla 3 / CP-03)
   RF-09, RF-10, RF-11, HU-06, HU-07, HU-08, HU-18
   ========================================================================== */

(function () {
  'use strict';

  let snapshot = null;
  let currentUser = null;
  let pendingPhotoDataUrl = '';

  function buildFolio(fugas) {
    const year = new Date().getFullYear();
    const nextNum = (fugas || []).length + 1;
    return 'FUG-' + year + '-' + String(nextNum).padStart(4, '0');
  }

  function renderZones() {
    const zones = SIMCRA.metrics.getLeaksByZone(snapshot.fugas);
    const total = (snapshot.fugas || []).length;
    const pendientes = (snapshot.fugas || []).filter(function (f) { return f.estado !== 'Atendida'; }).length;

    document.getElementById('fugasResumenBadge').textContent = total + ' totales · ' + pendientes + ' activas';

    const container = document.getElementById('zonesBreakdown');
    if (!zones.length) {
      container.innerHTML = '<div class="empty-state">Aún no hay fugas registradas.</div>';
      return;
    }

    const max = zones[0].total || 1;
    container.innerHTML = zones.slice(0, 6).map(function (z) {
      const pct = Math.round((z.total / max) * 100);
      return (
        '<div class="hbar-row">' +
        '  <div class="hbar-head">' +
        '    <span class="fw-600">' + SIMCRA.ui.esc(z.ubicacion) + '</span>' +
        '    <span class="tabular-nums text-secondary">' + z.total + ' reporte(s)</span>' +
        '  </div>' +
        '  <div class="hbar-track"><div class="hbar-fill" style="width:' + pct + '%;"></div></div>' +
        '</div>'
      );
    }).join('');
  }

  function renderTable() {
    const fEstado = document.getElementById('filterFugaEstado').value;
    const fPrio = document.getElementById('filterFugaPrioridad').value;
    const fTexto = document.getElementById('filterFugaTexto').value.trim().toLowerCase();
    const canUpdate = SIMCRA.auth.can('updateLeakStatus');

    const prioWeight = { Alta: 1, Media: 2, Baja: 3 };
    const statusWeight = { Pendiente: 1, 'En proceso': 2, Atendida: 3 };

    const rows = (snapshot.fugas || [])
      .filter(function (f) {
        if (fEstado && f.estado !== fEstado) return false;
        if (fPrio && f.prioridad !== fPrio) return false;
        if (fTexto) {
          const hay = (f.folio + ' ' + f.ubicacion + ' ' + f.descripcion + ' ' + (f.usuario_reporta || '')).toLowerCase();
          if (hay.indexOf(fTexto) === -1) return false;
        }
        return true;
      })
      .sort(function (a, b) {
        if (statusWeight[a.estado] !== statusWeight[b.estado]) {
          return (statusWeight[a.estado] || 9) - (statusWeight[b.estado] || 9);
        }
        if (prioWeight[a.prioridad] !== prioWeight[b.prioridad]) {
          return (prioWeight[a.prioridad] || 9) - (prioWeight[b.prioridad] || 9);
        }
        return String(b.fecha_reporte).localeCompare(String(a.fecha_reporte));
      });

    const tbody = document.getElementById('fugasTableBody');
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="9" class="empty-state">No se encontraron reportes de fuga con estos filtros.</td></tr>';
      return;
    }

    tbody.innerHTML = rows.map(function (f) {
      const photoHtml = f.fotografia
        ? '<img src="' + f.fotografia + '" class="thumb-photo" alt="Evidencia fuga" data-view-photo="' + f.id_fuga + '">'
        : '<span class="xs text-muted">Sin foto</span>';

      let actionHtml = '<span class="xs text-muted">Solo consulta</span>';
      if (canUpdate) {
        actionHtml =
          '<select class="form-control" style="min-width:130px;padding:.32rem .5rem;font-size:.8rem;" data-status-fuga="' + f.id_fuga + '">' +
          '  <option value="Pendiente"' + (f.estado === 'Pendiente' ? ' selected' : '') + '>Pendiente</option>' +
          '  <option value="En proceso"' + (f.estado === 'En proceso' ? ' selected' : '') + '>En proceso</option>' +
          '  <option value="Atendida"' + (f.estado === 'Atendida' ? ' selected' : '') + '>Atendida</option>' +
          '</select>';
      }

      return (
        '<tr>' +
        '  <td class="font-mono fw-700">' + SIMCRA.ui.esc(f.folio) + '</td>' +
        '  <td class="small tabular-nums">' + SIMCRA.ui.fmtDateTime(f.fecha_reporte) + '<br><span class="xs text-muted">' + SIMCRA.ui.esc(f.usuario_reporta || 'Comunidad') + '</span></td>' +
        '  <td><div class="fw-600">' + SIMCRA.ui.esc(f.ubicacion) + '</div><div class="xs text-muted">' + SIMCRA.ui.esc(f.tipo || 'General') + '</div></td>' +
        '  <td class="small">' + SIMCRA.ui.esc(f.descripcion) + '</td>' +
        '  <td>' + photoHtml + '</td>' +
        '  <td>' + SIMCRA.ui.priorityBadge(f.prioridad) + '</td>' +
        '  <td>' + SIMCRA.ui.leakStatusBadge(f.estado) + '</td>' +
        '  <td class="small tabular-nums">' + (f.fecha_atencion ? SIMCRA.ui.fmtDateTime(f.fecha_atencion) : '—') + '</td>' +
        '  <td class="no-print">' + actionHtml + '</td>' +
        '</tr>'
      );
    }).join('');
  }

  async function refresh() {
    snapshot = await SIMCRA.repo.getAllSnapshot();
    renderZones();
    renderTable();
  }

  document.addEventListener('DOMContentLoaded', async function () {
    const ctx = await SIMCRA.layout.mount({
      pageKey: 'fugas',
      title: 'Reporte de Fugas',
      subtitle: 'Atención ciudadana, fotografía de evidencia y seguimiento operativo'
    });
    if (!ctx) return;

    currentUser = ctx.user;
    snapshot = ctx.snapshot;

    if (!SIMCRA.auth.can('reportLeak')) {
      document.getElementById('cardFugaForm').classList.add('hidden');
      document.querySelector('.grid-split-form').style.gridTemplateColumns = '1fr';
    }

    // Poblar catálogos
    document.getElementById('fugaUbicacion').innerHTML = SIMCRA.config.UBICACIONES_CAMPUS.map(function (u) {
      return '<option value="' + SIMCRA.ui.esc(u) + '">' + SIMCRA.ui.esc(u) + '</option>';
    }).join('');

    document.getElementById('fugaTipo').innerHTML = SIMCRA.config.TIPOS_FUGA.map(function (t) {
      return '<option value="' + SIMCRA.ui.esc(t) + '">' + SIMCRA.ui.esc(t) + '</option>';
    }).join('');

    // Manejo de fotografía (RF-10)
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

    // Envío de reporte de fuga (Criterio de Aceptación HU-06 / CP-03)
    document.getElementById('fugaForm').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      try {
        const ubicacion = document.getElementById('fugaUbicacion').value;
        const tipo = document.getElementById('fugaTipo').value;
        const prioridad = document.getElementById('fugaPrioridad').value;
        const descripcion = document.getElementById('fugaDescripcion').value.trim();
        const fecha_reporte = SIMCRA.ui.nowDateTimeISO();
        const folio = buildFolio(snapshot.fugas);

        const matchEd = String(ubicacion).match(/Edificio [A-D]/i);
        const edificio = matchEd ? matchEd[0] : 'General';
        const litrosEst = prioridad === 'Alta' ? 900 : (prioridad === 'Media' ? 400 : 150);

        await SIMCRA.repo.create('fugas', {
          folio: folio,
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
          detalle: 'Nuevo reporte ' + folio + ' en ' + ubicacion + ' (Prioridad ' + prioridad + ').'
        });

        // Mostrar confirmación con número de reporte (CP-03)
        document.getElementById('folioNumber').textContent = folio;
        document.getElementById('folioDetails').textContent =
          'Ubicación: ' + ubicacion + ' · Reportó: ' + currentUser.nombre + ' · Fecha: ' + SIMCRA.ui.fmtDateTime(fecha_reporte);
        document.getElementById('folioBanner').classList.remove('hidden');

        // Limpiar formulario
        document.getElementById('fugaDescripcion').value = '';
        pendingPhotoDataUrl = '';
        fotoInput.value = '';
        previewImg.classList.add('hidden');
        removeBtn.classList.add('hidden');

        await refresh();
        SIMCRA.ui.toast('Reporte ' + folio + ' registrado con estado Pendiente.', 'success');
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
      }
    });

    // Cambio de estado por mantenimiento (RF-11, HU-08)
    document.getElementById('fugasTableBody').addEventListener('change', async function (ev) {
      const sel = ev.target.closest('[data-status-fuga]');
      if (!sel) return;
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
      SIMCRA.ui.toast('Estado actualizado a "' + newStatus + '".', 'success');
    });

    // Ampliar fotografía en modal
    document.getElementById('fugasTableBody').addEventListener('click', function (ev) {
      const img = ev.target.closest('[data-view-photo]');
      if (!img) return;
      const id = Number(img.getAttribute('data-view-photo'));
      const fuga = snapshot.fugas.find(function (f) { return Number(f.id_fuga) === id; });
      if (!fuga || !fuga.fotografia) return;
      SIMCRA.ui.openModal({
        title: 'Evidencia · ' + fuga.folio + ' (' + fuga.ubicacion + ')',
        bodyHtml:
          '<img src="' + fuga.fotografia + '" alt="Fotografía de la fuga" style="width:100%;border-radius:10px;margin-bottom:.75rem;">' +
          '<p class="small mb-0"><strong>Descripción:</strong> ' + SIMCRA.ui.esc(fuga.descripcion) + '</p>'
      });
    });

    document.getElementById('filterFugaEstado').addEventListener('change', renderTable);
    document.getElementById('filterFugaPrioridad').addEventListener('change', renderTable);
    document.getElementById('filterFugaTexto').addEventListener('input', renderTable);

    document.getElementById('btnExportFugasCsv').addEventListener('click', function () {
      const headers = ['Folio', 'Fecha Reporte', 'Ubicación', 'Tipo', 'Descripción', 'Prioridad', 'Estado', 'Fecha Atención', 'Reportó'];
      const rows = (snapshot.fugas || []).map(function (f) {
        return [f.folio, f.fecha_reporte, f.ubicacion, f.tipo, f.descripcion, f.prioridad, f.estado, f.fecha_atencion, f.usuario_reporta];
      });
      SIMCRA.ui.exportCSV('Gota-0_Fugas.csv', headers, rows);
      SIMCRA.ui.toast('Archivo CSV descargado.', 'success');
    });

    await refresh();
  });
})();
