/* ==========================================================================
   SIMCRA - Controlador de Registro y Comparación de Consumo (Pantalla 2)
   RF-05, RF-06, RF-13, RF-14, RF-15, HU-03, HU-12
   ========================================================================== */

(function () {
  'use strict';

  let snapshot = null;
  let currentUser = null;

  function updateCalculation() {
    const ini = Number(document.getElementById('consLectIni').value) || 0;
    const fin = Number(document.getElementById('consLectFin').value) || 0;
    const diff = Math.max(0, fin - ini);
    const alumnos = Number(snapshot.settings.poblacion_alumnos) || 1200;
    const perStudent = alumnos > 0 ? (diff / alumnos).toFixed(2) : '0.00';

    document.getElementById('consCalculadoDisplay').textContent = SIMCRA.ui.fmtLiters(diff);
    document.getElementById('consPerStudentPreview').textContent =
      'Consumo estimado por alumno: ' + perStudent + ' L/alumno (' + SIMCRA.ui.fmtNumber(alumnos) + ' alumnos)';
    return diff;
  }

  function renderComparison() {
    const pA = document.getElementById('comparePeriodA').value;
    const pB = document.getElementById('comparePeriodB').value;
    const mA = SIMCRA.metrics.getPeriodMetrics(snapshot, pA);
    const mB = SIMCRA.metrics.getPeriodMetrics(snapshot, pB);

    SIMCRA.charts.drawBarChart(document.getElementById('chartConsumoPeriodos'), {
      labels: ['Promedio Diario (L)', 'Total Periodo (L / 10)', 'L/Alumno·Día (x1000)'],
      datasets: [
        {
          label: SIMCRA.ui.fmtPeriod(pA),
          color: '#64748b',
          values: [mA.consumoPromedioDiario, Math.round(mA.totalLitros / 10), Math.round(mA.litrosPorAlumnoDia * 1000)]
        },
        {
          label: SIMCRA.ui.fmtPeriod(pB),
          color: '#0284c7',
          values: [mB.consumoPromedioDiario, Math.round(mB.totalLitros / 10), Math.round(mB.litrosPorAlumnoDia * 1000)]
        }
      ],
      unit: ''
    });

    const diffDaily = mB.consumoPromedioDiario - mA.consumoPromedioDiario;
    const pct = mA.consumoPromedioDiario > 0 ? ((diffDaily / mA.consumoPromedioDiario) * 100).toFixed(1) : '0.0';
    const good = diffDaily <= 0;

    document.getElementById('compareSummaryGrid').innerHTML =
      '<div class="tip-card">' +
      '  <div class="xs text-muted">' + SIMCRA.ui.esc(SIMCRA.ui.fmtPeriod(pA)) + '</div>' +
      '  <div class="fw-700 tabular-nums">' + SIMCRA.ui.fmtLiters(mA.consumoPromedioDiario) + '/día</div>' +
      '  <div class="xs text-secondary">' + SIMCRA.ui.fmtNumber(mA.litrosPorAlumnoDia, 2) + ' L/alumno·día</div>' +
      '</div>' +
      '<div class="tip-card">' +
      '  <div class="xs text-muted">' + SIMCRA.ui.esc(SIMCRA.ui.fmtPeriod(pB)) + '</div>' +
      '  <div class="fw-700 tabular-nums">' + SIMCRA.ui.fmtLiters(mB.consumoPromedioDiario) + '/día</div>' +
      '  <div class="xs text-secondary">' + SIMCRA.ui.fmtNumber(mB.litrosPorAlumnoDia, 2) + ' L/alumno·día</div>' +
      '</div>' +
      '<div class="tip-card">' +
      '  <div class="xs text-muted">Variación diaria</div>' +
      '  <div class="fw-700 ' + (good ? 'text-eco' : 'text-danger') + '">' + (diffDaily > 0 ? '+' : '') + pct + '%</div>' +
      '  <div class="xs text-secondary">' + (diffDaily > 0 ? '+' : '') + SIMCRA.ui.fmtLiters(diffDaily) + '/día</div>' +
      '</div>';
  }

  function renderTable() {
    const fPer = document.getElementById('filterConsPeriodo').value;
    const fCis = document.getElementById('filterConsCisterna').value;
    const canDelete = SIMCRA.auth.can('recordConsumption');
    const alumnos = Number(snapshot.settings.poblacion_alumnos) || 1200;
    const umbral = Math.round(
      (Number(snapshot.settings.consumo_diario_esperado) || 15500) *
      (1 + (Number(snapshot.settings.alerta_consumo_porcentaje) || 25) / 100)
    );

    const cisMap = {};
    (snapshot.cisternas || []).forEach(function (c) { cisMap[c.id_cisterna] = c.nombre; });

    const rows = (snapshot.consumos || [])
      .filter(function (c) {
        const p = c.periodo || String(c.fecha).slice(0, 7);
        if (fPer && p !== fPer) return false;
        if (fCis && String(c.id_cisterna) !== fCis) return false;
        return true;
      })
      .sort(function (a, b) { return String(b.fecha).localeCompare(String(a.fecha)); });

    const tbody = document.getElementById('consumoTableBody');
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="10" class="empty-state">No existen registros de consumo para los filtros seleccionados.</td></tr>';
      return;
    }

    tbody.innerHTML = rows.map(function (c) {
      const litros = Number(c.litros) || 0;
      const anormal = litros > umbral;
      const perAl = (litros / alumnos).toFixed(2);
      return (
        '<tr>' +
        '  <td class="tabular-nums">' + SIMCRA.ui.fmtDate(c.fecha) + '</td>' +
        '  <td>' + SIMCRA.ui.esc(c.periodo || String(c.fecha).slice(0, 7)) + '</td>' +
        '  <td>' + SIMCRA.ui.esc(cisMap[c.id_cisterna] || 'General') + '</td>' +
        '  <td class="text-right tabular-nums">' + SIMCRA.ui.fmtNumber(c.lectura_inicial) + '</td>' +
        '  <td class="text-right tabular-nums">' + SIMCRA.ui.fmtNumber(c.lectura_final) + '</td>' +
        '  <td class="text-right fw-700 tabular-nums">' + SIMCRA.ui.fmtLiters(litros) + '</td>' +
        '  <td class="text-right tabular-nums">' + perAl + ' L</td>' +
        '  <td>' + (anormal ? '<span class="badge badge-danger">Anormal</span>' : '<span class="badge badge-eco">Normal</span>') + '</td>' +
        '  <td class="small text-secondary">' + SIMCRA.ui.esc(c.observaciones || '—') + '</td>' +
        '  <td class="no-print">' + (canDelete ? '<button type="button" class="btn btn-ghost btn-sm text-danger" data-del-cons="' + c.id_consumo + '">Eliminar</button>' : '—') + '</td>' +
        '</tr>'
      );
    }).join('');
  }

  async function refresh() {
    snapshot = await SIMCRA.repo.getAllSnapshot();

    const cisOpts = (snapshot.cisternas || []).map(function (c) {
      return '<option value="' + c.id_cisterna + '">' + SIMCRA.ui.esc(c.nombre) + '</option>';
    }).join('');
    document.getElementById('consCisterna').innerHTML = cisOpts;
    const fCis = document.getElementById('filterConsCisterna');
    const prevCis = fCis.value;
    fCis.innerHTML = '<option value="">Todas las cisternas</option>' + cisOpts;
    fCis.value = prevCis;

    // Sugerir última lectura final como lectura inicial
    const sorted = (snapshot.consumos || []).slice().sort(function (a, b) {
      return Number(b.lectura_final || 0) - Number(a.lectura_final || 0);
    });
    const lastFinal = sorted.length ? Number(sorted[0].lectura_final || 0) : 0;
    document.getElementById('consLectIni').value = lastFinal;
    document.getElementById('consLectFin').value = lastFinal + 14500;
    updateCalculation();

    // Poblar periodos
    const periods = SIMCRA.metrics.getAvailablePeriods(snapshot);
    const fPer = document.getElementById('filterConsPeriodo');
    const prevPer = fPer.value;
    fPer.innerHTML = '<option value="">Todos los periodos</option>' + periods.slice().reverse().map(function (p) {
      return '<option value="' + p + '">' + SIMCRA.ui.esc(SIMCRA.ui.fmtPeriod(p)) + '</option>';
    }).join('');
    fPer.value = prevPer;

    const selA = document.getElementById('comparePeriodA');
    const selB = document.getElementById('comparePeriodB');
    const prevA = selA.value;
    const prevB = selB.value;
    const perOpts = periods.map(function (p) {
      return '<option value="' + p + '">' + SIMCRA.ui.esc(SIMCRA.ui.fmtPeriod(p)) + '</option>';
    }).join('');
    selA.innerHTML = perOpts;
    selB.innerHTML = perOpts;
    selA.value = prevA || periods[0] || '';
    selB.value = prevB || periods[periods.length - 1] || '';

    renderComparison();
    renderTable();
  }

  document.addEventListener('DOMContentLoaded', async function () {
    const ctx = await SIMCRA.layout.mount({
      pageKey: 'consumo',
      title: 'Registro de Consumo',
      subtitle: 'Medición diaria de litros consumidos, alertas de anomalías y análisis por periodo'
    });
    if (!ctx) return;

    currentUser = ctx.user;
    snapshot = ctx.snapshot;

    if (!SIMCRA.auth.can('recordConsumption')) {
      document.getElementById('cardConsumoForm').classList.add('hidden');
      document.querySelector('.grid-split-form').style.gridTemplateColumns = '1fr';
    }

    document.getElementById('consFecha').value = SIMCRA.ui.todayISO();
    document.getElementById('consLectIni').addEventListener('input', updateCalculation);
    document.getElementById('consLectFin').addEventListener('input', updateCalculation);
    document.getElementById('comparePeriodA').addEventListener('change', renderComparison);
    document.getElementById('comparePeriodB').addEventListener('change', renderComparison);
    document.getElementById('filterConsPeriodo').addEventListener('change', renderTable);
    document.getElementById('filterConsCisterna').addEventListener('change', renderTable);

    document.getElementById('consumoForm').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      try {
        const fecha = document.getElementById('consFecha').value;
        const id_cisterna = Number(document.getElementById('consCisterna').value);
        const lectura_inicial = Number(document.getElementById('consLectIni').value);
        const lectura_final = Number(document.getElementById('consLectFin').value);
        const observaciones = document.getElementById('consObs').value.trim();

        if (lectura_final <= lectura_inicial) {
          throw new Error('La lectura final debe ser mayor a la lectura inicial.');
        }

        const litros = lectura_final - lectura_inicial;
        const periodo = String(fecha).slice(0, 7);

        await SIMCRA.repo.create('consumos', {
          fecha: fecha,
          id_cisterna: id_cisterna,
          lectura_inicial: lectura_inicial,
          lectura_final: lectura_final,
          litros: litros,
          periodo: periodo,
          observaciones: observaciones,
          usuario: currentUser.nombre
        }, {
          modulo: 'Consumo',
          detalle: 'Consumo registrado el ' + fecha + ': ' + litros + ' L.'
        });

        document.getElementById('consObs').value = '';
        await refresh();

        const umbral = Math.round(
          (Number(snapshot.settings.consumo_diario_esperado) || 15500) *
          (1 + (Number(snapshot.settings.alerta_consumo_porcentaje) || 25) / 100)
        );
        if (litros > umbral) {
          SIMCRA.ui.toast('¡Alerta RF-13! Consumo anormal (' + SIMCRA.ui.fmtLiters(litros) + '). Verificar posibles fugas.', 'warning');
        } else {
          SIMCRA.ui.toast('Consumo de ' + SIMCRA.ui.fmtLiters(litros) + ' registrado correctamente.', 'success');
        }
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
      }
    });

    document.getElementById('consumoTableBody').addEventListener('click', async function (ev) {
      const btn = ev.target.closest('[data-del-cons]');
      if (!btn) return;
      if (!confirm('¿Eliminar este registro de consumo?')) return;
      const id = Number(btn.getAttribute('data-del-cons'));
      await SIMCRA.repo.remove('consumos', id, {
        modulo: 'Consumo',
        detalle: 'Se eliminó el registro de consumo #' + id + '.'
      });
      await refresh();
      SIMCRA.ui.toast('Registro de consumo eliminado.', 'info');
    });

    document.getElementById('btnExportConsumoCsv').addEventListener('click', function () {
      const headers = ['ID', 'Fecha', 'Periodo', 'Lectura Inicial', 'Lectura Final', 'Litros', 'Observaciones'];
      const rows = (snapshot.consumos || []).map(function (c) {
        return [c.id_consumo, c.fecha, c.periodo, c.lectura_inicial, c.lectura_final, c.litros, c.observaciones];
      });
      SIMCRA.ui.exportCSV('Gota-0_Consumo_Agua.csv', headers, rows);
      SIMCRA.ui.toast('Archivo CSV descargado.', 'success');
    });

    await refresh();
    window.addEventListener('resize', renderComparison);
  });
})();
