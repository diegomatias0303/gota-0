/* ==========================================================================
   SIMCRA - Controlador de Metas, Impacto Ambiental y Reportes
   RF-16, RF-17, RF-18, HU-14, HU-15, HU-16, HU-19, HU-20 y Sección 17
   ========================================================================== */

(function () {
  'use strict';

  let snapshot = null;

  function updateObjetivoFromBase() {
    const impact = SIMCRA.metrics.getImpactComparison(snapshot);
    const base = impact.antes.consumoPromedioDiario || Number(snapshot.settings.consumo_diario_esperado) || 18000;
    const pct = Number(document.getElementById('metaPorcentaje').value) || 0;
    const obj = Math.round(base * (1 - pct / 100));
    document.getElementById('metaObjetivo').value = obj;
    document.getElementById('metaBaseHelper').textContent =
      'Línea base actual: ' + SIMCRA.ui.fmtLiters(base) + '/día → Con -' + pct + '% el objetivo es ' + SIMCRA.ui.fmtLiters(obj) + '/día.';
  }

  async function refresh() {
    snapshot = await SIMCRA.repo.getAllSnapshot();
    const impact = SIMCRA.metrics.getImpactComparison(snapshot);
    const canManageGoals = SIMCRA.auth.can('manageGoals');

    // 1. Indicadores Ambientales y por Alumno (RF-17, HU-19)
    document.getElementById('envKpiGrid').innerHTML =
      '<article class="kpi-card eco">' +
      '  <div class="kpi-top"><span class="kpi-label">Ahorro Diario de Agua</span><span class="kpi-icon">💧</span></div>' +
      '  <div class="kpi-value">' + SIMCRA.ui.fmtLiters(impact.ahorroDiarioLitros) + '</div>' +
      '  <div class="kpi-foot">Reducción del ' + impact.reduccionPct + '% frente a la línea base</div>' +
      '</article>' +
      '<article class="kpi-card">' +
      '  <div class="kpi-top"><span class="kpi-label">Consumo por Alumno/Día</span><span class="kpi-icon">🎓</span></div>' +
      '  <div class="kpi-value">' + SIMCRA.ui.fmtNumber(impact.despues.litrosPorAlumnoDia, 2) + ' L</div>' +
      '  <div class="kpi-foot">Antes: ' + SIMCRA.ui.fmtNumber(impact.antes.litrosPorAlumnoDia, 2) + ' L/alumno·día</div>' +
      '</article>' +
      '<article class="kpi-card eco">' +
      '  <div class="kpi-top"><span class="kpi-label">Proyección Ahorro Anual</span><span class="kpi-icon">🌍</span></div>' +
      '  <div class="kpi-value">' + SIMCRA.ui.fmtLiters(impact.ahorroAnualEstimadoLitros) + '</div>' +
      '  <div class="kpi-foot">Equivalente a ~' + impact.pipasAnualesEvitadas + ' pipas/año (200 días)</div>' +
      '</article>' +
      '<article class="kpi-card navy">' +
      '  <div class="kpi-top"><span class="kpi-label">CO₂ Evitado (Transporte)</span><span class="kpi-icon">🍃</span></div>' +
      '  <div class="kpi-value">' + SIMCRA.ui.fmtNumber(impact.co2EvitadoKg, 1) + ' kg</div>' +
      '  <div class="kpi-foot">Menor traslado y bombeo de pipas externas</div>' +
      '</article>';

    // 2. Tabla Antes vs Después (Sección 17)
    document.getElementById('impactPeriodsBadge').textContent =
      SIMCRA.ui.fmtPeriod(impact.antes.periodo) + ' vs ' + SIMCRA.ui.fmtPeriod(impact.despues.periodo);
    document.getElementById('thAntes').textContent = 'Antes (' + SIMCRA.ui.fmtPeriod(impact.antes.periodo) + ')';
    document.getElementById('thDespues').textContent = 'Después (' + SIMCRA.ui.fmtPeriod(impact.despues.periodo) + ')';

    const rowsImpact = [
      {
        label: 'Consumo promedio diario',
        antes: SIMCRA.ui.fmtLiters(impact.antes.consumoPromedioDiario) + '/día',
        despues: SIMCRA.ui.fmtLiters(impact.despues.consumoPromedioDiario) + '/día',
        delta: (impact.reduccionPct >= 0 ? '-' : '+') + Math.abs(impact.reduccionPct) + '% (' + SIMCRA.ui.fmtLiters(impact.ahorroDiarioLitros) + ' ahorrados/día)',
        good: impact.reduccionPct >= 0
      },
      {
        label: 'Litros por alumno / día (RF-17)',
        antes: SIMCRA.ui.fmtNumber(impact.antes.litrosPorAlumnoDia, 2) + ' L',
        despues: SIMCRA.ui.fmtNumber(impact.despues.litrosPorAlumnoDia, 2) + ' L',
        delta: (impact.despues.litrosPorAlumnoDia <= impact.antes.litrosPorAlumnoDia ? 'Reducción' : 'Incremento') + ' de ' +
               Math.abs(impact.despues.litrosPorAlumnoDia - impact.antes.litrosPorAlumnoDia).toFixed(2) + ' L/alumno',
        good: impact.despues.litrosPorAlumnoDia <= impact.antes.litrosPorAlumnoDia
      },
      {
        label: 'Número de pipas al mes',
        antes: impact.antes.numPipas + ' pipas',
        despues: impact.despues.numPipas + ' pipas',
        delta: impact.ahorroPipas >= 0 ? (impact.ahorroPipas + ' pipas menos') : (Math.abs(impact.ahorroPipas) + ' pipas adicionales'),
        good: impact.ahorroPipas >= 0
      },
      {
        label: 'Gasto mensual en pipas',
        antes: SIMCRA.ui.fmtCurrency(impact.antes.gastoPipas),
        despues: SIMCRA.ui.fmtCurrency(impact.despues.gastoPipas),
        delta: impact.ahorroPesos >= 0 ? ('Ahorro de ' + SIMCRA.ui.fmtCurrency(impact.ahorroPesos)) : ('+' + SIMCRA.ui.fmtCurrency(Math.abs(impact.ahorroPesos))),
        good: impact.ahorroPesos >= 0
      },
      {
        label: 'Fugas reportadas en el periodo',
        antes: impact.antes.numFugas + ' fugas',
        despues: impact.despues.numFugas + ' fugas (' + impact.despues.fugasAtendidas + ' atendidas)',
        delta: 'Mayor detección oportuna comunitaria',
        good: true
      },
      {
        label: 'Litros desperdiciados estimados por fugas',
        antes: SIMCRA.ui.fmtLiters(impact.antes.litrosDesperdiciados),
        despues: SIMCRA.ui.fmtLiters(impact.despues.litrosDesperdiciados),
        delta: impact.antes.litrosDesperdiciados >= impact.despues.litrosDesperdiciados
          ? ('-' + SIMCRA.ui.fmtLiters(impact.antes.litrosDesperdiciados - impact.despues.litrosDesperdiciados) + ' menos desperdicio')
          : ('+' + SIMCRA.ui.fmtLiters(impact.despues.litrosDesperdiciados - impact.antes.litrosDesperdiciados)),
        good: impact.antes.litrosDesperdiciados >= impact.despues.litrosDesperdiciados
      },
      {
        label: 'Tiempo promedio de atención a fugas',
        antes: SIMCRA.ui.fmtHours(impact.antes.tiempoPromedioAtencionHoras),
        despues: SIMCRA.ui.fmtHours(impact.despues.tiempoPromedioAtencionHoras),
        delta: impact.mejoraTiempoHoras >= 0
          ? ('-' + impact.mejoraTiempoHoras + ' h más rápido')
          : ('+' + Math.abs(impact.mejoraTiempoHoras) + ' h'),
        good: impact.mejoraTiempoHoras >= 0
      }
    ];

    document.getElementById('impactTableBody').innerHTML = rowsImpact.map(function (r) {
      return (
        '<tr>' +
        '  <td class="fw-600">' + SIMCRA.ui.esc(r.label) + '</td>' +
        '  <td class="text-right tabular-nums">' + SIMCRA.ui.esc(r.antes) + '</td>' +
        '  <td class="text-right tabular-nums fw-700">' + SIMCRA.ui.esc(r.despues) + '</td>' +
        '  <td class="text-right"><span class="badge ' + (r.good ? 'badge-eco' : 'badge-danger') + '">' + SIMCRA.ui.esc(r.delta) + '</span></td>' +
        '</tr>'
      );
    }).join('');

    // 3. Metas
    const metasContainer = document.getElementById('metasListContainer');
    const metas = (snapshot.metas || []).slice().sort(function (a, b) {
      return String(b.periodo).localeCompare(String(a.periodo));
    });

    if (!metas.length) {
      metasContainer.innerHTML = '<div class="empty-state">No hay metas configuradas aún.</div>';
    } else {
      metasContainer.innerHTML = metas.map(function (meta) {
        const st = SIMCRA.metrics.getGoalStatus(meta, snapshot);
        const pctWidth = Math.min(100, st.porcentajeUsoObjetivo || 0);
        const tone = st.actualDiario === 0 ? '' : (st.cumplido ? 'eco' : 'danger');
        return (
          '<div class="tip-card mb-2">' +
          '  <div class="flex items-center justify-between gap-1 flex-wrap">' +
          '    <h4>' + SIMCRA.ui.esc(SIMCRA.ui.fmtPeriod(meta.periodo)) + ' · Reducción objetivo -' + meta.porcentaje_reduccion + '%</h4>' +
          '    <div class="flex items-center gap-1">' +
          '      <span class="badge ' + (st.actualDiario === 0 ? 'badge-neutral' : (st.cumplido ? 'badge-eco' : 'badge-danger')) + '">' +
                   (st.actualDiario === 0 ? 'Programada' : (st.cumplido ? 'Meta cumplida' : 'Sobre objetivo')) +
          '      </span>' +
                 (canManageGoals ? '<button type="button" class="btn btn-ghost btn-sm text-danger no-print" data-del-meta="' + meta.id_meta + '">✕</button>' : '') +
          '    </div>' +
          '  </div>' +
          '  <p>' + SIMCRA.ui.esc(meta.descripcion || 'Meta institucional de ahorro de agua.') + '</p>' +
          '  <div class="small tabular-nums">Objetivo: <strong>' + SIMCRA.ui.fmtLiters(st.objetivoDiario) + '/día</strong> · Actual: <strong>' + (st.actualDiario ? SIMCRA.ui.fmtLiters(st.actualDiario) + '/día' : 'Sin mediciones aún') + '</strong></div>' +
          '  <div class="progress-track mt-1"><div class="progress-bar ' + tone + '" style="width:' + pctWidth + '%;"></div></div>' +
          '</div>'
        );
      }).join('');
    }

    // 4. Recomendaciones (HU-16)
    document.getElementById('tipsGrid').innerHTML = SIMCRA.config.RECOMENDACIONES_AHORRO.map(function (t) {
      return (
        '<article class="tip-card">' +
        '  <div class="flex items-center justify-between gap-1">' +
        '    <span class="badge badge-primary">' + SIMCRA.ui.esc(t.publico) + '</span>' +
        '    <span class="xs fw-700 text-eco">' + SIMCRA.ui.esc(t.ahorroEstimado) + '</span>' +
        '  </div>' +
        '  <h4>' + SIMCRA.ui.esc(t.titulo) + '</h4>' +
        '  <p>' + SIMCRA.ui.esc(t.descripcion) + '</p>' +
        '</article>'
      );
    }).join('');

    updateObjetivoFromBase();
  }

  document.addEventListener('DOMContentLoaded', async function () {
    const ctx = await SIMCRA.layout.mount({
      pageKey: 'metas-reportes',
      title: 'Metas, Impacto y Reportes',
      subtitle: 'Evaluación Antes vs Después, ahorro ambiental y reportes mensuales'
    });
    if (!ctx) return;

    snapshot = ctx.snapshot;

    if (!SIMCRA.auth.can('manageGoals')) {
      document.getElementById('cardMetaForm').classList.add('hidden');
      document.querySelector('.grid-split-form').style.gridTemplateColumns = '1fr';
    }
    if (!SIMCRA.auth.can('exportReports')) {
      document.getElementById('reportActionButtons').classList.add('hidden');
    }

    document.getElementById('metaPorcentaje').addEventListener('input', updateObjetivoFromBase);

    document.getElementById('metaForm').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      try {
        const impact = SIMCRA.metrics.getImpactComparison(snapshot);
        const record = {
          periodo: document.getElementById('metaPeriodo').value,
          porcentaje_reduccion: Number(document.getElementById('metaPorcentaje').value),
          consumo_base: impact.antes.consumoPromedioDiario || 18650,
          consumo_objetivo: Number(document.getElementById('metaObjetivo').value),
          descripcion: document.getElementById('metaDesc').value.trim()
        };

        await SIMCRA.repo.create('metas', record, {
          modulo: 'Metas',
          detalle: 'Nueva meta para ' + record.periodo + ': -' + record.porcentaje_reduccion + '% (' + record.consumo_objetivo + ' L/día).'
        });

        document.getElementById('metaDesc').value = '';
        await refresh();
        SIMCRA.ui.toast('Meta de reducción guardada correctamente.', 'success');
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
      }
    });

    document.getElementById('metasListContainer').addEventListener('click', async function (ev) {
      const btn = ev.target.closest('[data-del-meta]');
      if (!btn) return;
      if (!confirm('¿Eliminar esta meta de reducción?')) return;
      const id = Number(btn.getAttribute('data-del-meta'));
      await SIMCRA.repo.remove('metas', id, {
        modulo: 'Metas',
        detalle: 'Se eliminó la meta #' + id + '.'
      });
      await refresh();
      SIMCRA.ui.toast('Meta eliminada.', 'info');
    });

    document.getElementById('btnPrintReport').addEventListener('click', function () {
      window.print();
    });

    document.getElementById('btnExportResumenCsv').addEventListener('click', function () {
      const periods = SIMCRA.metrics.getAvailablePeriods(snapshot);
      const headers = ['Periodo', 'Consumo Total (L)', 'Promedio Diario (L)', 'Litros/Alumno/Día', 'Pipas', 'Gasto Pipas (MXN)', 'Fugas Reportadas', 'Tiempo Prom. Atención (h)'];
      const rows = periods.map(function (p) {
        const m = SIMCRA.metrics.getPeriodMetrics(snapshot, p);
        return [
          p,
          m.totalLitros,
          m.consumoPromedioDiario,
          m.litrosPorAlumnoDia,
          m.numPipas,
          m.gastoPipas,
          m.numFugas,
          m.tiempoPromedioAtencionHoras
        ];
      });
      SIMCRA.ui.exportCSV('Gota-0_Reporte_Mensual_Indicadores.csv', headers, rows);
      SIMCRA.ui.toast('Reporte mensual CSV descargado.', 'success');
    });

    await refresh();
  });
})();
