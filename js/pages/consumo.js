/* ==========================================================================
   Gota-0 - Controlador de Consumo de Agua (Secciones Separadas + Dato Primero)
   ========================================================================== */

(function () {
  'use strict';

  let snapshot = null;
  let currentUser = null;
  let tabs = null;

  function updateCalculation() {
    const ini = Number(document.getElementById('consLectIni').value) || 0;
    const fin = Number(document.getElementById('consLectFin').value) || 0;
    const diff = Math.max(0, Math.round(fin - ini));
    const alumnos = Number(snapshot.settings.poblacion_alumnos) || 1200;
    const perStudent = alumnos > 0 ? (diff / alumnos).toFixed(2) : '0.00';

    document.getElementById('consCalculadoDisplay').textContent = SIMCRA.ui.fmtLiters(diff);
    document.getElementById('consPerStudentPreview').textContent = perStudent + ' L/alumno';
    return diff;
  }

  function renderComparisonTiles() {
    if (!snapshot) return;
    const pA = document.getElementById('comparePeriodA').value;
    const pB = document.getElementById('comparePeriodB').value;
    const mA = SIMCRA.metrics.getPeriodMetrics(snapshot, pA);
    const mB = SIMCRA.metrics.getPeriodMetrics(snapshot, pB);

    const diffDaily = mB.consumoPromedioDiario - mA.consumoPromedioDiario;
    const pct = mA.consumoPromedioDiario > 0 ? ((diffDaily / mA.consumoPromedioDiario) * 100).toFixed(1) : '0.0';
    const good = diffDaily <= 0;

    document.getElementById('compareSummaryGrid').innerHTML = [
      SIMCRA.ui.renderDataTile({
        key: 'cons_cmp_a',
        tone: 'navy',
        label: SIMCRA.ui.fmtPeriod(pA),
        value: SIMCRA.ui.fmtLiters(mA.consumoPromedioDiario),
        modalTitle: 'Detalle Consumo · ' + SIMCRA.ui.fmtPeriod(pA),
        kv: [
          { k: 'Promedio diario', v: SIMCRA.ui.fmtLiters(mA.consumoPromedioDiario) },
          { k: 'Total acumulado', v: SIMCRA.ui.fmtLiters(mA.totalLitros) },
          { k: 'Litros / alumno·día', v: SIMCRA.ui.fmtNumber(mA.litrosPorAlumnoDia, 2) + ' L' },
          { k: 'Registros', v: String(mA.registrosConsumo) }
        ],
        description: 'Periodo base seleccionado para comparación directa de consumo escolar.'
      }),
      SIMCRA.ui.renderDataTile({
        key: 'cons_cmp_b',
        label: SIMCRA.ui.fmtPeriod(pB),
        value: SIMCRA.ui.fmtLiters(mB.consumoPromedioDiario),
        modalTitle: 'Detalle Consumo · ' + SIMCRA.ui.fmtPeriod(pB),
        kv: [
          { k: 'Promedio diario', v: SIMCRA.ui.fmtLiters(mB.consumoPromedioDiario) },
          { k: 'Total acumulado', v: SIMCRA.ui.fmtLiters(mB.totalLitros) },
          { k: 'Litros / alumno·día', v: SIMCRA.ui.fmtNumber(mB.litrosPorAlumnoDia, 2) + ' L' },
          { k: 'Registros', v: String(mB.registrosConsumo) }
        ],
        description: 'Periodo de comparación actual para medir eficacia de las medidas de ahorro.'
      }),
      SIMCRA.ui.renderDataTile({
        key: 'cons_cmp_diff',
        tone: good ? 'eco' : 'danger',
        label: 'Variación (%)',
        value: (diffDaily > 0 ? '+' : '') + pct + '%',
        modalTitle: 'Variación entre Periodos (HU-12)',
        kv: [
          { k: 'Variación porcentual', v: (diffDaily > 0 ? '+' : '') + pct + '%' },
          { k: 'Diferencia diaria', v: (diffDaily > 0 ? '+' : '') + SIMCRA.ui.fmtLiters(diffDaily) },
          { k: 'Periodo A', v: SIMCRA.ui.fmtPeriod(pA) },
          { k: 'Periodo B', v: SIMCRA.ui.fmtPeriod(pB) }
        ],
        description: good
          ? 'Reducción favorable en el consumo promedio diario de agua del plantel.'
          : 'Incremento detectado respecto al periodo de referencia; se recomienda revisar posibles fugas.'
      })
    ].join('');
  }

  function renderChart() {
    if (!snapshot) return;
    const pA = document.getElementById('comparePeriodA').value;
    const pB = document.getElementById('comparePeriodB').value;
    const mA = SIMCRA.metrics.getPeriodMetrics(snapshot, pA);
    const mB = SIMCRA.metrics.getPeriodMetrics(snapshot, pB);

    const lbl = document.getElementById('chartCompareLabel');
    if (lbl) lbl.textContent = SIMCRA.ui.fmtPeriod(pA) + ' vs ' + SIMCRA.ui.fmtPeriod(pB);

    SIMCRA.charts.drawBarChart(document.getElementById('chartConsumoPeriodos'), {
      labels: ['Prom. Diario (L)', 'Total (L / 10)', 'L/Alumno (x1000)'],
      datasets: [
        {
          label: SIMCRA.ui.fmtPeriod(pA),
          color: '#7f9db9',
          values: [mA.consumoPromedioDiario, Math.round(mA.totalLitros / 10), Math.round(mA.litrosPorAlumnoDia * 1000)]
        },
        {
          label: SIMCRA.ui.fmtPeriod(pB),
          color: '#0054e3',
          values: [mB.consumoPromedioDiario, Math.round(mB.totalLitros / 10), Math.round(mB.litrosPorAlumnoDia * 1000)]
        }
      ],
      unit: ''
    });
  }

  function openConsumptionDetail(c, cisName, anormal, perAl) {
    const canDelete = SIMCRA.auth.can('recordConsumption');
    const delBtn = canDelete
      ? '<button type="button" class="btn btn-danger" id="modalDelConsumo">Eliminar registro</button>'
      : '';

    SIMCRA.ui.openModal({
      title: 'Consumo · ' + SIMCRA.ui.fmtDate(c.fecha),
      bodyHtml: SIMCRA.ui.buildDetailBody(
        [
          { k: 'Fecha / Periodo', v: SIMCRA.ui.fmtDate(c.fecha) + ' (' + (c.periodo || String(c.fecha).slice(0, 7)) + ')' },
          { k: 'Cisterna', v: cisName },
          { k: 'Lectura inicial', v: SIMCRA.ui.fmtNumber(c.lectura_inicial) + ' L' },
          { k: 'Lectura final', v: SIMCRA.ui.fmtNumber(c.lectura_final) + ' L' },
          { k: 'Consumo total', v: SIMCRA.ui.fmtLiters(c.litros) },
          { k: 'Consumo / alumno', v: perAl + ' L (' + (anormal ? 'ANORMAL' : 'NORMAL') + ')' },
          { k: 'Registró', v: c.usuario || '—' }
        ],
        c.observaciones || 'Sin observaciones registradas.'
      ),
      footerHtml: delBtn + '<button type="button" class="btn btn-outline" id="simcraModalOk">Cerrar</button>'
    });

    const btn = document.getElementById('modalDelConsumo');
    if (btn) {
      btn.addEventListener('click', async function () {
        if (!confirm('¿Eliminar este registro de consumo?')) return;
        try {
          await SIMCRA.repo.remove('consumos', c.id_consumo, {
            modulo: 'Consumo',
            detalle: 'Se eliminó el registro de consumo #' + c.id_consumo + '.'
          });
          SIMCRA.ui.closeModal();
          await refresh();
          SIMCRA.ui.toast('Registro de consumo eliminado.', 'info');
        } catch (err) {
          SIMCRA.ui.toast(err.message, 'error');
        }
      });
    }
  }

  function renderTable() {
    const fPer = document.getElementById('filterConsPeriodo').value;
    const fCis = document.getElementById('filterConsCisterna').value;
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
      tbody.innerHTML = '<tr><td colspan="6" class="empty-state">No existen registros de consumo.</td></tr>';
      return;
    }

    tbody.innerHTML = rows.map(function (c) {
      const litros = Number(c.litros) || 0;
      const anormal = litros > umbral;
      const perAl = (litros / alumnos).toFixed(2);
      return (
        '<tr class="clickable-row" data-open-cons="' + c.id_consumo + '">' +
        '  <td class="font-mono">' + SIMCRA.ui.fmtDate(c.fecha) + '</td>' +
        '  <td>' + SIMCRA.ui.esc(cisMap[c.id_cisterna] || 'General') + '</td>' +
        '  <td class="text-right font-mono fw-700">' + SIMCRA.ui.fmtLiters(litros) + '</td>' +
        '  <td class="text-right font-mono">' + perAl + ' L</td>' +
        '  <td>' + (anormal ? '<span class="badge badge-danger">ANORMAL</span>' : '<span class="badge badge-eco">NORMAL</span>') + '</td>' +
        '  <td class="no-print"><button type="button" class="btn btn-outline btn-sm" data-open-cons="' + c.id_consumo + '">Abrir</button></td>' +
        '</tr>'
      );
    }).join('');
  }

  async function refresh(preloadedSnapshot) {
    snapshot = preloadedSnapshot || (await SIMCRA.repo.getAllSnapshot());

    document.getElementById('tabBadgeConsumos').textContent = String((snapshot.consumos || []).length);

    const soloCisternas = (snapshot.cisternas || []).filter(function (c) { return (c.tipo || 'Cisterna') === 'Cisterna'; });
    const listCis = soloCisternas.length ? soloCisternas : (snapshot.cisternas || []);
    const cisOpts = listCis.map(function (c) {
      return '<option value="' + c.id_cisterna + '">' + SIMCRA.ui.esc(c.nombre) + '</option>';
    }).join('');
    document.getElementById('consCisterna').innerHTML = cisOpts;
    const fCis = document.getElementById('filterConsCisterna');
    const prevCis = fCis.value;
    fCis.innerHTML = '<option value="">Todas las cisternas</option>' + cisOpts;
    fCis.value = prevCis;

    const sorted = (snapshot.consumos || []).slice().sort(function (a, b) {
      return Number(b.lectura_final || 0) - Number(a.lectura_final || 0);
    });
    const lastFinal = sorted.length ? Number(sorted[0].lectura_final || 0) : 0;
    document.getElementById('consLectIni').value = lastFinal;
    document.getElementById('consLectFin').value = lastFinal + 14500;
    updateCalculation();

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

    renderComparisonTiles();
    if (!tabs || tabs.getActive() === 'grafica') renderChart();
    renderTable();
  }

  document.addEventListener('DOMContentLoaded', async function () {
    const ctx = await SIMCRA.layout.mount({
      pageKey: 'consumo',
      title: 'Consumo de Agua',
      subtitle: 'Indicadores comparativos, gráfica por periodo, captura diaria e historial separado de consumos.'
    });
    if (!ctx) return;

    currentUser = ctx.user;
    snapshot = ctx.snapshot;

    if (!SIMCRA.auth.can('recordConsumption')) {
      document.getElementById('tabBtnRegistrarConsumo').classList.add('hidden');
    }

    tabs = SIMCRA.ui.initTabs('consumoTabs', {
      defaultTab: 'indicadores',
      onChange: function (tabId) {
        if (tabId === 'grafica') renderChart();
      }
    });

    document.getElementById('consFecha').value = SIMCRA.ui.todayISO();
    document.getElementById('consLectIni').addEventListener('input', updateCalculation);
    document.getElementById('consLectFin').addEventListener('input', updateCalculation);
    document.getElementById('comparePeriodA').addEventListener('change', function () { renderComparisonTiles(); renderChart(); });
    document.getElementById('comparePeriodB').addEventListener('change', function () { renderComparisonTiles(); renderChart(); });
    document.getElementById('filterConsPeriodo').addEventListener('change', renderTable);
    document.getElementById('filterConsCisterna').addEventListener('change', renderTable);

    document.getElementById('consumoTableBody').addEventListener('click', function (ev) {
      const el = ev.target.closest('[data-open-cons]');
      if (!el) return;
      const id = Number(el.getAttribute('data-open-cons'));
      const c = (snapshot.consumos || []).find(function (x) { return Number(x.id_consumo) === id; });
      if (!c) return;
      const cis = (snapshot.cisternas || []).find(function (x) { return Number(x.id_cisterna) === Number(c.id_cisterna); });
      const alumnos = Number(snapshot.settings.poblacion_alumnos) || 1200;
      const umbral = Math.round((Number(snapshot.settings.consumo_diario_esperado) || 15500) * (1 + (Number(snapshot.settings.alerta_consumo_porcentaje) || 25) / 100));
      openConsumptionDetail(c, cis ? cis.nombre : 'General', Number(c.litros) > umbral, (Number(c.litros) / alumnos).toFixed(2));
    });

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

        const litros = Math.round(lectura_final - lectura_inicial);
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

        const umbral = Math.round((Number(snapshot.settings.consumo_diario_esperado) || 15500) * (1 + (Number(snapshot.settings.alerta_consumo_porcentaje) || 25) / 100));
        if (litros > umbral) {
          SIMCRA.ui.toast('¡Alerta RF-13! Consumo anormal (' + SIMCRA.ui.fmtLiters(litros) + ').', 'warning');
        } else {
          SIMCRA.ui.toast('Consumo de ' + SIMCRA.ui.fmtLiters(litros) + ' registrado.', 'success');
        }
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
      }
    });

    document.getElementById('btnExportConsumoCsv').addEventListener('click', function () {
      const headers = ['ID', 'Fecha', 'Periodo', 'Lectura Inicial', 'Lectura Final', 'Litros', 'Observaciones'];
      const rows = (snapshot.consumos || []).map(function (c) {
        return [c.id_consumo, c.fecha, c.periodo, c.lectura_inicial, c.lectura_final, c.litros, c.observaciones];
      });
      SIMCRA.ui.exportCSV('Gota-0_Consumo_Agua.csv', headers, rows);
      SIMCRA.ui.toast('Archivo CSV descargado.', 'success');
    });

    await refresh(ctx.snapshot);
    window.addEventListener('resize', function () {
      if (tabs && tabs.getActive() === 'grafica') renderChart();
    });
  });
})();
