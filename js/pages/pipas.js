/* ==========================================================================
   SIMCRA - Controlador de Pipas y Control de Gastos (RF-07, RF-08, HU-13)
   ========================================================================== */

(function () {
  'use strict';

  let snapshot = null;
  let currentUser = null;

  function render() {
    const filterMes = document.getElementById('filterPipaMes').value;
    const canManage = SIMCRA.auth.can('managePipas');
    const alumnos = Number(snapshot.settings.poblacion_alumnos) || 1200;

    const cisMap = {};
    (snapshot.cisternas || []).forEach(function (c) { cisMap[c.id_cisterna] = c.nombre; });

    const allPipas = (snapshot.pipas || []).slice().sort(function (a, b) {
      return String(b.fecha).localeCompare(String(a.fecha));
    });

    const filtered = allPipas.filter(function (p) {
      return !filterMes || String(p.fecha).slice(0, 7) === filterMes;
    });

    const totalPipas = filtered.length;
    const totalLitros = filtered.reduce(function (s, p) { return s + (Number(p.litros) || 0); }, 0);
    const totalCosto = filtered.reduce(function (s, p) { return s + (Number(p.costo) || 0); }, 0);
    const costoProm = totalPipas > 0 ? totalCosto / totalPipas : 0;

    document.getElementById('pipasKpiGrid').innerHTML =
      '<article class="kpi-card warning">' +
      '  <div class="kpi-top"><span class="kpi-label">Gasto Total en Pipas</span><span class="kpi-icon">💰</span></div>' +
      '  <div class="kpi-value">' + SIMCRA.ui.fmtCurrency(totalCosto) + '</div>' +
      '  <div class="kpi-foot">' + (filterMes ? SIMCRA.ui.fmtPeriod(filterMes) : 'Histórico completo') + '</div>' +
      '</article>' +
      '<article class="kpi-card">' +
      '  <div class="kpi-top"><span class="kpi-label">Pipas Recibidas</span><span class="kpi-icon">🚛</span></div>' +
      '  <div class="kpi-value">' + totalPipas + '</div>' +
      '  <div class="kpi-foot">Promedio por pipa: ' + SIMCRA.ui.fmtCurrency(costoProm) + '</div>' +
      '</article>' +
      '<article class="kpi-card navy">' +
      '  <div class="kpi-top"><span class="kpi-label">Agua Abastecida</span><span class="kpi-icon">💧</span></div>' +
      '  <div class="kpi-value">' + SIMCRA.ui.fmtLiters(totalLitros) + '</div>' +
      '  <div class="kpi-foot">Costo por litro: ' + (totalLitros > 0 ? '$' + (totalCosto / totalLitros).toFixed(3) : '$0') + '</div>' +
      '</article>' +
      '<article class="kpi-card eco">' +
      '  <div class="kpi-top"><span class="kpi-label">Gasto por Alumno</span><span class="kpi-icon">🎓</span></div>' +
      '  <div class="kpi-value">' + SIMCRA.ui.fmtCurrency(alumnos > 0 ? totalCosto / alumnos : 0) + '</div>' +
      '  <div class="kpi-foot">Población: ' + SIMCRA.ui.fmtNumber(alumnos) + ' alumnos</div>' +
      '</article>';

    // Gráfica de gasto mensual
    const byMonth = {};
    allPipas.forEach(function (p) {
      const m = String(p.fecha).slice(0, 7);
      byMonth[m] = (byMonth[m] || 0) + (Number(p.costo) || 0);
    });
    const months = Object.keys(byMonth).sort();

    SIMCRA.charts.drawBarChart(document.getElementById('chartGastoPipas'), {
      labels: months.map(function (m) { return SIMCRA.ui.fmtPeriod(m); }),
      datasets: [
        {
          label: 'Gasto mensual',
          color: '#e69500',
          values: months.map(function (m) { return byMonth[m]; })
        }
      ],
      unit: '$'
    });

    // Tabla
    const tbody = document.getElementById('pipasTableBody');
    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="9" class="empty-state">No hay pipas registradas en este periodo.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(function (p) {
      const unitCost = Number(p.litros) > 0 ? (Number(p.costo) / Number(p.litros)).toFixed(3) : '0.000';
      return (
        '<tr>' +
        '  <td class="tabular-nums">' + SIMCRA.ui.fmtDate(p.fecha) + '</td>' +
        '  <td>' + SIMCRA.ui.esc(cisMap[p.id_cisterna] || 'General') + '</td>' +
        '  <td class="fw-600">' + SIMCRA.ui.esc(p.proveedor) + '</td>' +
        '  <td class="text-right tabular-nums">' + SIMCRA.ui.fmtLiters(p.litros) + '</td>' +
        '  <td class="text-right fw-700 tabular-nums">' + SIMCRA.ui.fmtCurrency(p.costo) + '</td>' +
        '  <td class="text-right tabular-nums text-muted">$' + unitCost + '</td>' +
        '  <td>' + SIMCRA.ui.esc(p.responsable) + '</td>' +
        '  <td class="small text-secondary">' + SIMCRA.ui.esc(p.observaciones || '—') + '</td>' +
        '  <td class="no-print">' + (canManage ? '<button type="button" class="btn btn-ghost btn-sm text-danger" data-del-pipa="' + p.id_pipa + '">Eliminar</button>' : '—') + '</td>' +
        '</tr>'
      );
    }).join('');
  }

  async function refresh() {
    snapshot = await SIMCRA.repo.getAllSnapshot();

    const soloCisternas = (snapshot.cisternas || []).filter(function (c) { return (c.tipo || 'Cisterna') === 'Cisterna'; });
    document.getElementById('pipaCisterna').innerHTML = (soloCisternas.length ? soloCisternas : (snapshot.cisternas || [])).map(function (c) {
      return '<option value="' + c.id_cisterna + '">' + SIMCRA.ui.esc(c.nombre) + ' (' + SIMCRA.ui.fmtLiters(c.capacidad) + ')</option>';
    }).join('');

    const months = {};
    (snapshot.pipas || []).forEach(function (p) { months[String(p.fecha).slice(0, 7)] = true; });
    const sortedMonths = Object.keys(months).sort().reverse();
    const sel = document.getElementById('filterPipaMes');
    const prev = sel.value;
    sel.innerHTML = '<option value="">Todos los meses</option>' + sortedMonths.map(function (m) {
      return '<option value="' + m + '">' + SIMCRA.ui.esc(SIMCRA.ui.fmtPeriod(m)) + '</option>';
    }).join('');
    sel.value = prev;

    render();
  }

  document.addEventListener('DOMContentLoaded', async function () {
    const ctx = await SIMCRA.layout.mount({
      pageKey: 'pipas',
      title: 'Pipas y Gastos',
      subtitle: 'Control de abastecimiento externo y gasto económico del plantel'
    });
    if (!ctx) return;

    currentUser = ctx.user;
    snapshot = ctx.snapshot;

    if (!SIMCRA.auth.can('managePipas')) {
      document.getElementById('cardPipaForm').classList.add('hidden');
      document.querySelector('.grid-split-form').style.gridTemplateColumns = '1fr';
    }

    document.getElementById('pipaFecha').value = SIMCRA.ui.todayISO();
    document.getElementById('pipaResponsable').value = currentUser.nombre;
    document.getElementById('filterPipaMes').addEventListener('change', render);

    document.getElementById('pipaForm').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      try {
        const record = {
          fecha: document.getElementById('pipaFecha').value,
          id_cisterna: Number(document.getElementById('pipaCisterna').value) || null,
          litros: Number(document.getElementById('pipaLitros').value),
          costo: Number(document.getElementById('pipaCosto').value),
          proveedor: document.getElementById('pipaProveedor').value.trim(),
          responsable: document.getElementById('pipaResponsable').value.trim(),
          observaciones: document.getElementById('pipaObs').value.trim()
        };

        await SIMCRA.repo.create('pipas', record, {
          modulo: 'Pipas',
          detalle: 'Pipa de ' + record.litros + ' L por ' + SIMCRA.ui.fmtCurrency(record.costo) + ' (' + record.proveedor + ').'
        });

        document.getElementById('pipaObs').value = '';
        await refresh();
        SIMCRA.ui.toast('Abastecimiento de pipa registrado correctamente.', 'success');
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
      }
    });

    document.getElementById('pipasTableBody').addEventListener('click', async function (ev) {
      const btn = ev.target.closest('[data-del-pipa]');
      if (!btn) return;
      if (!confirm('¿Eliminar este registro de pipa?')) return;
      const id = Number(btn.getAttribute('data-del-pipa'));
      await SIMCRA.repo.remove('pipas', id, {
        modulo: 'Pipas',
        detalle: 'Se eliminó el registro de pipa #' + id + '.'
      });
      await refresh();
      SIMCRA.ui.toast('Registro eliminado.', 'info');
    });

    document.getElementById('btnExportPipasCsv').addEventListener('click', function () {
      const headers = ['ID', 'Fecha', 'Proveedor', 'Litros', 'Costo MXN', 'Responsable', 'Observaciones'];
      const rows = (snapshot.pipas || []).map(function (p) {
        return [p.id_pipa, p.fecha, p.proveedor, p.litros, p.costo, p.responsable, p.observaciones];
      });
      SIMCRA.ui.exportCSV('Gota-0_Pipas_Gastos.csv', headers, rows);
      SIMCRA.ui.toast('Archivo CSV descargado.', 'success');
    });

    await refresh();
    window.addEventListener('resize', render);
  });
})();
