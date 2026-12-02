/* ==========================================================================
   Gota-0 - Metas, Impacto Ambiental y Reportes (Secciones Separadas + Dato Primero)
   ========================================================================== */

(function () {
  'use strict';

  let snapshot = null;

  const TIP_SHORT_METRICS = [
    { label: 'LLAVES', metric: '-30 L/d' },
    { label: 'FUGAS', metric: '-500 L/d' },
    { label: 'RIEGO', metric: '-25%' },
    { label: 'FLOTADORES', metric: '0 DESB.' },
    { label: 'LIMPIEZA', metric: '-60%' },
    { label: 'AIREADORES', metric: '-40%' }
  ];

  function updateObjetivoFromBase() {
    const impact = SIMCRA.metrics.getImpactComparison(snapshot);
    const base = impact.antes.consumoPromedioDiario || Number(snapshot.settings.consumo_diario_esperado) || 18000;
    const pct = Number(document.getElementById('metaPorcentaje').value) || 0;
    const obj = Math.round(base * (1 - pct / 100));
    document.getElementById('metaObjetivo').value = obj;
    document.getElementById('metaBaseHelper').textContent =
      'Base: ' + SIMCRA.ui.fmtLiters(base) + '/d → Objetivo (-' + pct + '%): ' + SIMCRA.ui.fmtLiters(obj) + '/d';
  }

  function openGoalDetail(meta, st) {
    const canManageGoals = SIMCRA.auth.can('manageGoals');
    const statusTxt = st.actualDiario === 0 ? 'PROGRAMADA' : (st.cumplido ? 'META CUMPLIDA' : 'SOBRE OBJETIVO');
    const delBtn = canManageGoals
      ? '<button type="button" class="btn btn-danger" id="modalDelMeta">Eliminar meta</button>'
      : '';

    SIMCRA.ui.openModal({
      title: 'Meta · ' + SIMCRA.ui.fmtPeriod(meta.periodo) + ' (-' + meta.porcentaje_reduccion + '%)',
      bodyHtml: SIMCRA.ui.buildDetailBody(
        [
          { k: 'Periodo', v: SIMCRA.ui.fmtPeriod(meta.periodo) },
          { k: 'Estado', v: statusTxt },
          { k: 'Reducción objetivo', v: '-' + meta.porcentaje_reduccion + '%' },
          { k: 'Consumo base', v: SIMCRA.ui.fmtLiters(meta.consumo_base || 18650) + '/día' },
          { k: 'Objetivo diario', v: SIMCRA.ui.fmtLiters(st.objetivoDiario) + '/día' },
          { k: 'Consumo real', v: st.actualDiario ? SIMCRA.ui.fmtLiters(st.actualDiario) + '/día' : 'Sin mediciones' }
        ],
        meta.descripcion || 'Meta institucional de ahorro de agua.'
      ),
      footerHtml: delBtn + '<button type="button" class="btn btn-outline" id="simcraModalOk">Cerrar</button>'
    });

    const btn = document.getElementById('modalDelMeta');
    if (btn) {
      btn.addEventListener('click', async function () {
        if (!confirm('¿Eliminar esta meta de reducción?')) return;
        try {
          await SIMCRA.repo.remove('metas', meta.id_meta, {
            modulo: 'Metas',
            detalle: 'Se eliminó la meta #' + meta.id_meta + '.'
          });
          SIMCRA.ui.closeModal();
          await refresh();
          SIMCRA.ui.toast('Meta eliminada.', 'info');
        } catch (err) {
          SIMCRA.ui.toast(err.message, 'error');
        }
      });
    }
  }

  async function refresh(preloadedSnapshot) {
    snapshot = preloadedSnapshot || (await SIMCRA.repo.getAllSnapshot());
    const impact = SIMCRA.metrics.getImpactComparison(snapshot);

    document.getElementById('tabBadgeMetas').textContent = String((snapshot.metas || []).length);

    // 1. Indicadores Ambientales (SOLO DATO / %)
    document.getElementById('envKpiGrid').innerHTML = [
      SIMCRA.ui.renderDataTile({
        key: 'env_kpi_red',
        tone: 'eco',
        label: 'Reducción (%)',
        value: '-' + Math.abs(impact.reduccionPct) + '%',
        modalTitle: 'Reducción Diaria de Agua vs Línea Base',
        kv: [
          { k: 'Porcentaje reducción', v: '-' + Math.abs(impact.reduccionPct) + '%' },
          { k: 'Ahorro diario', v: SIMCRA.ui.fmtLiters(impact.ahorroDiarioLitros) },
          { k: 'Antes', v: SIMCRA.ui.fmtLiters(impact.antes.consumoPromedioDiario) + '/día' },
          { k: 'Después', v: SIMCRA.ui.fmtLiters(impact.despues.consumoPromedioDiario) + '/día' }
        ],
        description: 'Reducción lograda desde la implementación de Gota-0 respecto al periodo de línea base.'
      }),
      SIMCRA.ui.renderDataTile({
        key: 'env_kpi_alumno',
        label: 'L / Alumno·Día',
        value: SIMCRA.ui.fmtNumber(impact.despues.litrosPorAlumnoDia, 2) + ' L',
        modalTitle: 'Consumo por Alumno / Día (RF-17)',
        kv: [
          { k: 'Actual (Después)', v: SIMCRA.ui.fmtNumber(impact.despues.litrosPorAlumnoDia, 2) + ' L' },
          { k: 'Línea Base (Antes)', v: SIMCRA.ui.fmtNumber(impact.antes.litrosPorAlumnoDia, 2) + ' L' },
          { k: 'Población escolar', v: SIMCRA.ui.fmtNumber(impact.despues.alumnos) + ' alumnos' }
        ],
        description: 'Indicador institucional de eficiencia hídrica por estudiante.'
      }),
      SIMCRA.ui.renderDataTile({
        key: 'env_kpi_anual',
        tone: 'eco',
        label: 'Ahorro Anual',
        value: SIMCRA.ui.fmtLiters(impact.ahorroAnualEstimadoLitros),
        modalTitle: 'Proyección de Ahorro Anual (200 Días Lectivos)',
        kv: [
          { k: 'Litros proyectados/año', v: SIMCRA.ui.fmtLiters(impact.ahorroAnualEstimadoLitros) },
          { k: 'Pipas evitadas/año', v: '~' + impact.pipasAnualesEvitadas + ' pipas (10k L)' },
          { k: 'Ahorro mensual', v: SIMCRA.ui.fmtLiters(impact.ahorroMensualEstimadoLitros) }
        ],
        description: 'Proyección del ahorro hídrico acumulado durante un ciclo escolar completo de 200 días.'
      }),
      SIMCRA.ui.renderDataTile({
        key: 'env_kpi_co2',
        tone: 'navy',
        label: 'CO₂ Evitado',
        value: SIMCRA.ui.fmtNumber(impact.co2EvitadoKg, 1) + ' kg',
        modalTitle: 'Emisiones de CO₂ Evitadas (HU-19)',
        kv: [
          { k: 'CO₂ anual evitado', v: SIMCRA.ui.fmtNumber(impact.co2EvitadoKg, 1) + ' kg' },
          { k: 'Factor utilizado', v: '0.42 kg CO₂ / 1,000 L en pipa' }
        ],
        description: 'Reducción de huella de carbono derivada de disminuir viajes y bombeo de pipas externas.'
      })
    ].join('');

    // 2. Reporte Antes vs Después (tabla limpia; clic = explicación metodológica)
    document.getElementById('impactPeriodsBadge').textContent =
      SIMCRA.ui.fmtPeriod(impact.antes.periodo) + ' vs ' + SIMCRA.ui.fmtPeriod(impact.despues.periodo);
    document.getElementById('thAntes').textContent = 'Antes (' + impact.antes.periodo + ')';
    document.getElementById('thDespues').textContent = 'Después (' + impact.despues.periodo + ')';

    const rowsImpact = [
      {
        label: 'Consumo diario',
        antes: SIMCRA.ui.fmtLiters(impact.antes.consumoPromedioDiario),
        despues: SIMCRA.ui.fmtLiters(impact.despues.consumoPromedioDiario),
        delta: (impact.reduccionPct >= 0 ? '-' : '+') + Math.abs(impact.reduccionPct) + '%',
        good: impact.reduccionPct >= 0,
        detail: 'Ahorro diario neto de ' + SIMCRA.ui.fmtLiters(impact.ahorroDiarioLitros) + ' frente al periodo de línea base.'
      },
      {
        label: 'Litros / alumno·día',
        antes: SIMCRA.ui.fmtNumber(impact.antes.litrosPorAlumnoDia, 2) + ' L',
        despues: SIMCRA.ui.fmtNumber(impact.despues.litrosPorAlumnoDia, 2) + ' L',
        delta: (impact.despues.litrosPorAlumnoDia <= impact.antes.litrosPorAlumnoDia ? '-' : '+') +
               Math.abs(impact.despues.litrosPorAlumnoDia - impact.antes.litrosPorAlumnoDia).toFixed(2) + ' L',
        good: impact.despues.litrosPorAlumnoDia <= impact.antes.litrosPorAlumnoDia,
        detail: 'Calculado sobre ' + SIMCRA.ui.fmtNumber(impact.despues.alumnos) + ' alumnos oficiales (RF-17).'
      },
      {
        label: 'Pipas al mes',
        antes: String(impact.antes.numPipas),
        despues: String(impact.despues.numPipas),
        delta: impact.ahorroPipas >= 0 ? ('-' + impact.ahorroPipas + ' pipas') : ('+' + Math.abs(impact.ahorroPipas)),
        good: impact.ahorroPipas >= 0,
        detail: 'Disminución directa de solicitudes de abastecimiento externo en camión pipa.'
      },
      {
        label: 'Gasto en pipas',
        antes: SIMCRA.ui.fmtCurrency(impact.antes.gastoPipas),
        despues: SIMCRA.ui.fmtCurrency(impact.despues.gastoPipas),
        delta: impact.ahorroPesos >= 0 ? ('-' + SIMCRA.ui.fmtCurrency(impact.ahorroPesos)) : ('+' + SIMCRA.ui.fmtCurrency(Math.abs(impact.ahorroPesos))),
        good: impact.ahorroPesos >= 0,
        detail: 'Impacto económico mensual favorable para el presupuesto operativo del CBTis 166.'
      },
      {
        label: 'Desperdicio por fugas',
        antes: SIMCRA.ui.fmtLiters(impact.antes.litrosDesperdiciados),
        despues: SIMCRA.ui.fmtLiters(impact.despues.litrosDesperdiciados),
        delta: impact.antes.litrosDesperdiciados >= impact.despues.litrosDesperdiciados
          ? ('-' + SIMCRA.ui.fmtLiters(impact.antes.litrosDesperdiciados - impact.despues.litrosDesperdiciados))
          : ('+' + SIMCRA.ui.fmtLiters(impact.despues.litrosDesperdiciados - impact.antes.litrosDesperdiciados)),
        good: impact.antes.litrosDesperdiciados >= impact.despues.litrosDesperdiciados,
        detail: 'Volumen estimado perdido por fugas detectadas en ambos periodos.'
      },
      {
        label: 'Tiempo atención fugas',
        antes: SIMCRA.ui.fmtHours(impact.antes.tiempoPromedioAtencionHoras),
        despues: SIMCRA.ui.fmtHours(impact.despues.tiempoPromedioAtencionHoras),
        delta: impact.mejoraTiempoHoras >= 0 ? ('-' + impact.mejoraTiempoHoras + ' h') : ('+' + Math.abs(impact.mejoraTiempoHoras) + ' h'),
        good: impact.mejoraTiempoHoras >= 0,
        detail: 'Reducción en el tiempo promedio desde el reporte comunitario hasta el cierre por mantenimiento.'
      }
    ];

    document.getElementById('impactTableBody').innerHTML = rowsImpact.map(function (r, idx) {
      const key = 'impact_row_' + idx;
      SIMCRA.ui.registerDetail(key, {
        title: 'Evaluación · ' + r.label,
        bodyHtml: SIMCRA.ui.buildDetailBody(
          [
            { k: 'Antes (' + impact.antes.periodo + ')', v: r.antes },
            { k: 'Después (' + impact.despues.periodo + ')', v: r.despues },
            { k: 'Variación', v: r.delta },
            { k: 'Resultado', v: r.good ? 'FAVORABLE' : 'ATENCIÓN' }
          ],
          r.detail
        )
      });
      return (
        '<tr class="clickable-row" data-detail-key="' + key + '">' +
        '  <td class="fw-700">' + SIMCRA.ui.esc(r.label) + '</td>' +
        '  <td class="text-right font-mono">' + SIMCRA.ui.esc(r.antes) + '</td>' +
        '  <td class="text-right font-mono fw-700">' + SIMCRA.ui.esc(r.despues) + '</td>' +
        '  <td class="text-right"><span class="badge ' + (r.good ? 'badge-eco' : 'badge-danger') + '">' + SIMCRA.ui.esc(r.delta) + '</span></td>' +
        '  <td class="no-print"><button type="button" class="btn btn-outline btn-sm" data-detail-key="' + key + '">Abrir</button></td>' +
        '</tr>'
      );
    }).join('');

    // 3. Metas (SOLO PORCENTAJES A PRIMERA VISTA; CLIC = CONTENIDO COMPLETO)
    const metasContainer = document.getElementById('metasListContainer');
    const metas = (snapshot.metas || []).slice().sort(function (a, b) {
      return String(b.periodo).localeCompare(String(a.periodo));
    });

    if (!metas.length) {
      metasContainer.innerHTML = '<div class="empty-state">No hay metas configuradas.</div>';
    } else {
      metasContainer.innerHTML = metas.map(function (meta) {
        const st = SIMCRA.metrics.getGoalStatus(meta, snapshot);
        const pctWidth = Math.min(100, st.porcentajeUsoObjetivo || 0);
        const tone = st.actualDiario === 0 ? 'navy' : (st.cumplido ? 'eco' : 'danger');
        const statusTxt = st.actualDiario === 0 ? 'PROGRAMADA' : (st.cumplido ? 'CUMPLIDA' : 'EXCEDIDA');
        return (
          '<button type="button" class="kpi-card ' + tone + '" data-open-meta="' + meta.id_meta + '">' +
          '  <div class="kpi-top">' +
          '    <span class="kpi-label">' + SIMCRA.ui.esc(SIMCRA.ui.fmtPeriod(meta.periodo)) + '</span>' +
          '    <span class="kpi-open-cue">+</span>' +
          '  </div>' +
          '  <div class="kpi-body">' +
          '    <div class="kpi-value">-' + meta.porcentaje_reduccion + '%</div>' +
          '    <span class="badge ' + (tone === 'eco' ? 'badge-eco' : (tone === 'danger' ? 'badge-danger' : 'badge-neutral')) + '">' + statusTxt + '</span>' +
          '    <div class="progress-track mt-1" style="max-width:92%;"><div class="progress-bar ' + (tone === 'navy' ? '' : tone) + '" style="width:' + pctWidth + '%;"></div></div>' +
          '  </div>' +
          '  <div class="kpi-foot">▸ Abrir detalle</div>' +
          '</button>'
        );
      }).join('');
    }

    // 4. Recomendaciones (SOLO CIFRA / % A PRIMERA VISTA; CLIC = GUÍA COMPLETA)
    document.getElementById('tipsGrid').innerHTML = SIMCRA.config.RECOMENDACIONES_AHORRO.map(function (t, idx) {
      const m = TIP_SHORT_METRICS[idx] || { label: 'AHORRO', metric: 'OK' };
      return SIMCRA.ui.renderDataTile({
        key: 'tip_card_' + idx,
        tone: idx % 2 === 0 ? 'eco' : '',
        label: m.label,
        value: m.metric,
        modalTitle: t.titulo,
        kv: [
          { k: 'Público objetivo', v: t.publico },
          { k: 'Ahorro estimado', v: t.ahorroEstimado }
        ],
        description: t.descripcion
      });
    }).join('');

    updateObjetivoFromBase();
  }

  document.addEventListener('DOMContentLoaded', async function () {
    const ctx = await SIMCRA.layout.mount({
      pageKey: 'metas-reportes',
      title: 'Metas, Impacto y Reportes',
      subtitle: 'Secciones separadas para indicadores ambientales, reporte Antes vs Después, metas, alta de metas y buenas prácticas.'
    });
    if (!ctx) return;

    snapshot = ctx.snapshot;

    if (!SIMCRA.auth.can('manageGoals')) {
      document.getElementById('tabBtnNuevaMeta').classList.add('hidden');
    }
    if (!SIMCRA.auth.can('exportReports')) {
      document.getElementById('reportActionButtons').classList.add('hidden');
    }

    SIMCRA.ui.initTabs('metasTabs', { defaultTab: 'indicadores' });

    document.getElementById('metaPorcentaje').addEventListener('input', updateObjetivoFromBase);

    document.getElementById('metasListContainer').addEventListener('click', function (ev) {
      const btn = ev.target.closest('[data-open-meta]');
      if (!btn) return;
      const id = Number(btn.getAttribute('data-open-meta'));
      const meta = (snapshot.metas || []).find(function (m) { return Number(m.id_meta) === id; });
      if (!meta) return;
      openGoalDetail(meta, SIMCRA.metrics.getGoalStatus(meta, snapshot));
    });

    document.getElementById('metaForm').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      try {
        const impact = SIMCRA.metrics.getImpactComparison(snapshot);
        const record = {
          periodo: document.getElementById('metaPeriodo').value,
          porcentaje_reduccion: Number(document.getElementById('metaPorcentaje').value),
          consumo_base: impact.antes.consumoPromedioDiario || 18650,
          consumo_objetivo: Math.round(Number(document.getElementById('metaObjetivo').value)),
          descripcion: document.getElementById('metaDesc').value.trim()
        };

        await SIMCRA.repo.create('metas', record, {
          modulo: 'Metas',
          detalle: 'Nueva meta para ' + record.periodo + ': -' + record.porcentaje_reduccion + '%.'
        });

        document.getElementById('metaDesc').value = '';
        await refresh();
        SIMCRA.ui.toast('Meta de reducción guardada.', 'success');
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
      }
    });

    document.getElementById('btnPrintReport').addEventListener('click', function () { window.print(); });

    document.getElementById('btnExportResumenCsv').addEventListener('click', function () {
      const periods = SIMCRA.metrics.getAvailablePeriods(snapshot);
      const headers = ['Periodo', 'Consumo Total (L)', 'Promedio Diario (L)', 'Litros/Alumno/Día', 'Pipas', 'Gasto Pipas (MXN)', 'Fugas Reportadas', 'Tiempo Prom. Atención (h)'];
      const rows = periods.map(function (p) {
        const m = SIMCRA.metrics.getPeriodMetrics(snapshot, p);
        return [p, m.totalLitros, m.consumoPromedioDiario, m.litrosPorAlumnoDia, m.numPipas, m.gastoPipas, m.numFugas, m.tiempoPromedioAtencionHoras];
      });
      SIMCRA.ui.exportCSV('Gota-0_Reporte_Mensual_Indicadores.csv', headers, rows);
      SIMCRA.ui.toast('Reporte mensual CSV descargado.', 'success');
    });

    await refresh(ctx.snapshot);
  });
})();
