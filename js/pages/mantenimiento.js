/* ==========================================================================
   SIMCRA - Controlador de Acciones de Mantenimiento (RF-19, HU-17)
   ========================================================================== */

(function () {
  'use strict';

  let snapshot = null;
  let currentUser = null;

  async function refresh() {
    snapshot = await SIMCRA.repo.getAllSnapshot();
    const canManage = SIMCRA.auth.can('manageMaintenance');

    const fugaMap = {};
    (snapshot.fugas || []).forEach(function (f) { fugaMap[f.id_fuga] = f; });

    // Poblar selector de fugas
    const fugaOpts = '<option value="">Mantenimiento preventivo (sin fuga)</option>' +
      (snapshot.fugas || []).slice().reverse().map(function (f) {
        return '<option value="' + f.id_fuga + '">' + SIMCRA.ui.esc(f.folio + ' · ' + f.ubicacion + ' (' + f.estado + ')') + '</option>';
      }).join('');
    document.getElementById('mantFuga').innerHTML = fugaOpts;

    const list = (snapshot.mantenimientos || []).slice().sort(function (a, b) {
      return String(b.fecha).localeCompare(String(a.fecha));
    });

    const totalCosto = list.reduce(function (s, m) { return s + (Number(m.costo) || 0); }, 0);
    const vinculadas = list.filter(function (m) { return Boolean(m.id_fuga); }).length;
    const fugasAtendidas = (snapshot.fugas || []).filter(function (f) { return f.estado === 'Atendida'; }).length;

    document.getElementById('mantKpiGrid').innerHTML =
      '<article class="kpi-card eco">' +
      '  <div class="kpi-top"><span class="kpi-label">Acciones Registradas</span><span class="kpi-icon">🔧</span></div>' +
      '  <div class="kpi-value">' + list.length + '</div>' +
      '  <div class="kpi-foot">' + vinculadas + ' correctivas ligadas a fugas</div>' +
      '</article>' +
      '<article class="kpi-card">' +
      '  <div class="kpi-top"><span class="kpi-label">Inversión en Reparaciones</span><span class="kpi-icon">🛠️</span></div>' +
      '  <div class="kpi-value">' + SIMCRA.ui.fmtCurrency(totalCosto) + '</div>' +
      '  <div class="kpi-foot">Costo mucho menor a la compra de pipas adicionales</div>' +
      '</article>' +
      '<article class="kpi-card navy">' +
      '  <div class="kpi-top"><span class="kpi-label">Fugas Atendidas</span><span class="kpi-icon">✅</span></div>' +
      '  <div class="kpi-value">' + fugasAtendidas + '</div>' +
      '  <div class="kpi-foot">De ' + (snapshot.fugas || []).length + ' reportes registrados</div>' +
      '</article>';

    const tbody = document.getElementById('mantTableBody');
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty-state">No hay acciones de mantenimiento registradas.</td></tr>';
      return;
    }

    tbody.innerHTML = list.map(function (m) {
      const f = m.id_fuga ? fugaMap[m.id_fuga] : null;
      return (
        '<tr>' +
        '  <td class="tabular-nums">' + SIMCRA.ui.fmtDate(m.fecha) + '</td>' +
        '  <td>' + (f ? '<span class="font-mono fw-600">' + SIMCRA.ui.esc(f.folio) + '</span><br><span class="xs text-muted">' + SIMCRA.ui.esc(f.ubicacion) + '</span>' : '<span class="badge badge-neutral">Preventivo</span>') + '</td>' +
        '  <td class="fw-600">' + SIMCRA.ui.esc(m.actividad) + '</td>' +
        '  <td>' + SIMCRA.ui.esc(m.responsable) + '</td>' +
        '  <td class="text-right tabular-nums fw-600">' + SIMCRA.ui.fmtCurrency(m.costo) + '</td>' +
        '  <td class="small text-secondary">' + SIMCRA.ui.esc(m.observaciones || '—') + '</td>' +
        '  <td class="no-print">' + (canManage ? '<button type="button" class="btn btn-ghost btn-sm text-danger" data-del-mant="' + m.id_mantenimiento + '">Eliminar</button>' : '—') + '</td>' +
        '</tr>'
      );
    }).join('');
  }

  document.addEventListener('DOMContentLoaded', async function () {
    const ctx = await SIMCRA.layout.mount({
      pageKey: 'mantenimiento',
      title: 'Mantenimiento',
      subtitle: 'Registro de reparaciones hidráulicas preventivas y correctivas'
    });
    if (!ctx) return;

    currentUser = ctx.user;
    snapshot = ctx.snapshot;

    if (!SIMCRA.auth.can('manageMaintenance')) {
      document.getElementById('cardMantForm').classList.add('hidden');
      document.querySelector('.grid-split-form').style.gridTemplateColumns = '1fr';
    }

    document.getElementById('mantFecha').value = SIMCRA.ui.todayISO();
    document.getElementById('mantResponsable').value = currentUser.nombre;

    document.getElementById('mantForm').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      try {
        const id_fuga = document.getElementById('mantFuga').value ? Number(document.getElementById('mantFuga').value) : null;
        const record = {
          id_fuga: id_fuga,
          fecha: document.getElementById('mantFecha').value,
          actividad: document.getElementById('mantActividad').value.trim(),
          responsable: document.getElementById('mantResponsable').value.trim(),
          observaciones: document.getElementById('mantObs').value.trim(),
          costo: Number(document.getElementById('mantCosto').value) || 0
        };

        await SIMCRA.repo.create('mantenimientos', record, {
          modulo: 'Mantenimiento',
          detalle: 'Mantenimiento registrado: ' + record.actividad + ' (' + SIMCRA.ui.fmtCurrency(record.costo) + ').'
        });

        if (id_fuga && document.getElementById('mantCerrarFuga').checked) {
          await SIMCRA.repo.update('fugas', id_fuga, {
            estado: 'Atendida',
            fecha_atencion: SIMCRA.ui.nowDateTimeISO()
          }, {
            modulo: 'Fugas',
            detalle: 'Fuga #' + id_fuga + ' cerrada automáticamente al registrar mantenimiento.'
          });
        }

        document.getElementById('mantActividad').value = '';
        document.getElementById('mantObs').value = '';
        document.getElementById('mantCosto').value = '0';
        await refresh();
        SIMCRA.ui.toast('Acción de mantenimiento registrada correctamente.', 'success');
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
      }
    });

    document.getElementById('mantTableBody').addEventListener('click', async function (ev) {
      const btn = ev.target.closest('[data-del-mant]');
      if (!btn) return;
      if (!confirm('¿Eliminar este registro de mantenimiento?')) return;
      const id = Number(btn.getAttribute('data-del-mant'));
      await SIMCRA.repo.remove('mantenimientos', id, {
        modulo: 'Mantenimiento',
        detalle: 'Se eliminó el registro de mantenimiento #' + id + '.'
      });
      await refresh();
      SIMCRA.ui.toast('Registro eliminado.', 'info');
    });

    await refresh();
  });
})();
