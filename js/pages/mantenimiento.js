/* ==========================================================================
   Gota-0 - Controlador de Mantenimiento (Resumen SEPARADO del Historial)
   ========================================================================== */

(function () {
  'use strict';

  let snapshot = null;
  let currentUser = null;

  function openMantDetail(m, fuga) {
    const canManage = SIMCRA.auth.can('manageMaintenance');
    const delBtn = canManage
      ? '<button type="button" class="btn btn-danger" id="modalDelMant">Eliminar registro</button>'
      : '';

    SIMCRA.ui.openModal({
      title: 'Mantenimiento #' + m.id_mantenimiento + ' · ' + SIMCRA.ui.fmtDate(m.fecha),
      bodyHtml: SIMCRA.ui.buildDetailBody(
        [
          { k: 'Fecha', v: SIMCRA.ui.fmtDate(m.fecha) },
          { k: 'Fuga asociada', v: fuga ? (fuga.folio + ' · ' + fuga.ubicacion) : 'Preventivo' },
          { k: 'Actividad', v: m.actividad },
          { k: 'Responsable', v: m.responsable },
          { k: 'Costo refacciones', v: SIMCRA.ui.fmtCurrency(m.costo) }
        ],
        m.observaciones || 'Sin observaciones adicionales.'
      ),
      footerHtml: delBtn + '<button type="button" class="btn btn-outline" id="simcraModalOk">Cerrar</button>'
    });

    const btn = document.getElementById('modalDelMant');
    if (btn) {
      btn.addEventListener('click', async function () {
        if (!confirm('¿Eliminar este registro de mantenimiento?')) return;
        try {
          await SIMCRA.repo.remove('mantenimientos', m.id_mantenimiento, {
            modulo: 'Mantenimiento',
            detalle: 'Se eliminó el registro de mantenimiento #' + m.id_mantenimiento + '.'
          });
          SIMCRA.ui.closeModal();
          await refresh();
          SIMCRA.ui.toast('Registro eliminado.', 'info');
        } catch (err) {
          SIMCRA.ui.toast(err.message, 'error');
        }
      });
    }
  }

  async function refresh(preloadedSnapshot) {
    snapshot = preloadedSnapshot || (await SIMCRA.repo.getAllSnapshot());

    const fugaMap = {};
    (snapshot.fugas || []).forEach(function (f) { fugaMap[f.id_fuga] = f; });

    const fugaOpts = '<option value="">Preventivo (sin fuga)</option>' +
      (snapshot.fugas || []).slice().reverse().map(function (f) {
        return '<option value="' + f.id_fuga + '">' + SIMCRA.ui.esc(f.folio + ' · ' + f.ubicacion + ' (' + f.estado + ')') + '</option>';
      }).join('');
    document.getElementById('mantFuga').innerHTML = fugaOpts;

    const list = (snapshot.mantenimientos || []).slice().sort(function (a, b) {
      return String(b.fecha).localeCompare(String(a.fecha));
    });

    document.getElementById('tabBadgeMant').textContent = String(list.length);

    const totalCosto = list.reduce(function (s, m) { return s + (Number(m.costo) || 0); }, 0);
    const vinculadas = list.filter(function (m) { return Boolean(m.id_fuga); }).length;
    const totalFugas = (snapshot.fugas || []).length;
    const fugasAtendidas = (snapshot.fugas || []).filter(function (f) { return f.estado === 'Atendida'; }).length;
    const tasaAtencion = totalFugas > 0 ? Math.round((fugasAtendidas / totalFugas) * 100) : 100;

    // 1. Resumen (SOLO DATO / %)
    document.getElementById('mantKpiGrid').innerHTML = [
      SIMCRA.ui.renderDataTile({
        key: 'mant_kpi_acciones',
        tone: 'eco',
        label: 'Acciones',
        value: String(list.length),
        modalTitle: 'Acciones de Mantenimiento Registradas',
        kv: [
          { k: 'Total acciones', v: String(list.length) },
          { k: 'Correctivas (fugas)', v: String(vinculadas) },
          { k: 'Preventivas', v: String(list.length - vinculadas) }
        ],
        description: 'Historial acumulado de intervenciones preventivas y correctivas en la red hidráulica del plantel.'
      }),
      SIMCRA.ui.renderDataTile({
        key: 'mant_kpi_costo',
        label: 'Inversión Total',
        value: SIMCRA.ui.fmtCurrency(totalCosto),
        modalTitle: 'Inversión en Reparaciones y Refacciones',
        kv: [
          { k: 'Gasto acumulado', v: SIMCRA.ui.fmtCurrency(totalCosto) },
          { k: 'Costo promedio', v: SIMCRA.ui.fmtCurrency(list.length ? totalCosto / list.length : 0) }
        ],
        description: 'El mantenimiento oportuno cuesta una fracción mínima frente a la compra de pipas externas.'
      }),
      SIMCRA.ui.renderDataTile({
        key: 'mant_kpi_tasa',
        tone: 'navy',
        label: 'Fugas Resueltas',
        value: tasaAtencion + '%',
        progressPct: tasaAtencion,
        progressTone: 'eco',
        modalTitle: 'Tasa de Resolución de Fugas',
        kv: [
          { k: 'Porcentaje resuelto', v: tasaAtencion + '%' },
          { k: 'Fugas atendidas', v: String(fugasAtendidas) },
          { k: 'Reportes totales', v: String(totalFugas) }
        ],
        description: 'Proporción de reportes comunitarios de fuga cerrados satisfactoriamente.'
      })
    ].join('');

    // 2. Historial (tabla compacta · clic abre detalle completo)
    const tbody = document.getElementById('mantTableBody');
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="4" class="empty-state">No hay acciones registradas.</td></tr>';
      return;
    }

    tbody.innerHTML = list.map(function (m) {
      const f = m.id_fuga ? fugaMap[m.id_fuga] : null;
      return (
        '<tr class="clickable-row" data-open-mant="' + m.id_mantenimiento + '">' +
        '  <td class="font-mono">' + SIMCRA.ui.fmtDate(m.fecha) + '</td>' +
        '  <td>' + (f ? '<span class="font-mono fw-700">' + SIMCRA.ui.esc(f.folio) + '</span>' : '<span class="badge badge-neutral">PREVENTIVO</span>') + '</td>' +
        '  <td class="text-right font-mono fw-700">' + SIMCRA.ui.fmtCurrency(m.costo) + '</td>' +
        '  <td class="no-print"><button type="button" class="btn btn-outline btn-sm" data-open-mant="' + m.id_mantenimiento + '">Abrir</button></td>' +
        '</tr>'
      );
    }).join('');
  }

  document.addEventListener('DOMContentLoaded', async function () {
    const ctx = await SIMCRA.layout.mount({
      pageKey: 'mantenimiento',
      title: 'Mantenimiento',
      subtitle: 'Secciones separadas para indicadores operativos, registro de nuevas acciones e historial de reparaciones.'
    });
    if (!ctx) return;

    currentUser = ctx.user;
    snapshot = ctx.snapshot;

    if (!SIMCRA.auth.can('manageMaintenance')) {
      document.getElementById('tabBtnRegistrarMant').classList.add('hidden');
    }

    SIMCRA.ui.initTabs('mantTabs', { defaultTab: 'resumen' });

    document.getElementById('mantFecha').value = SIMCRA.ui.todayISO();
    document.getElementById('mantResponsable').value = currentUser.nombre;

    document.getElementById('mantTableBody').addEventListener('click', function (ev) {
      const el = ev.target.closest('[data-open-mant]');
      if (!el) return;
      const id = Number(el.getAttribute('data-open-mant'));
      const m = (snapshot.mantenimientos || []).find(function (x) { return Number(x.id_mantenimiento) === id; });
      if (!m) return;
      const fuga = m.id_fuga ? (snapshot.fugas || []).find(function (f) { return Number(f.id_fuga) === Number(m.id_fuga); }) : null;
      openMantDetail(m, fuga);
    });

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
            detalle: 'Fuga #' + id_fuga + ' cerrada al registrar mantenimiento.'
          });
        }

        document.getElementById('mantActividad').value = '';
        document.getElementById('mantObs').value = '';
        document.getElementById('mantCosto').value = '0';
        await refresh();
        SIMCRA.ui.toast('Acción de mantenimiento registrada.', 'success');
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
      }
    });

    await refresh(ctx.snapshot);
  });
})();
