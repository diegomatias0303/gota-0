/* ==========================================================================
   SIMCRA - Controlador del Dashboard / Cuadro de Mando (Pantalla 1)
   ========================================================================== */

(function () {
  'use strict';

  let state = { snapshot: null, alerts: [], selectedPeriod: '' };

  function renderDashboard() {
    const snap = state.snapshot;
    const period = state.selectedPeriod;
    const settings = snap.settings;
    const m = SIMCRA.metrics.getPeriodMetrics(snap, period);
    const impact = SIMCRA.metrics.getImpactComparison(snap);

    document.getElementById('dashPeriodSubtitle').textContent =
      'Indicadores del periodo ' + SIMCRA.ui.fmtPeriod(period) +
      ' · Población: ' + SIMCRA.ui.fmtNumber(settings.poblacion_alumnos) + ' alumnos';

    // 1. Alertas prioritarias arriba (máximo 3 visibles + acceso a todas)
    const alertsEl = document.getElementById('dashAlertsSection');
    if (state.alerts.length) {
      const topAlerts = state.alerts.slice(0, 3);
      alertsEl.innerHTML =
        '<div class="card">' +
        '  <div class="card-header">' +
        '    <h2 class="card-title">⚠️ Alertas Activas del Sistema (' + state.alerts.length + ')</h2>' +
        '    <button type="button" class="btn btn-outline btn-sm" id="btnViewAllAlerts">Ver todas las alertas</button>' +
        '  </div>' +
        '  <div class="card-body compact">' +
        topAlerts.map(function (a) {
          return (
            '<div class="alert-item ' + SIMCRA.ui.esc(a.severity) + '">' +
            '  <div style="flex:1;">' +
            '    <div class="alert-item-title">' + SIMCRA.ui.esc(a.titulo) + '</div>' +
            '    <div class="alert-item-desc">' + SIMCRA.ui.esc(a.descripcion) + '</div>' +
            '  </div>' +
            '  <a class="btn btn-outline btn-sm" href="' + SIMCRA.ui.esc(a.link) + '">Atender</a>' +
            '</div>'
          );
        }).join('') +
        '  </div>' +
        '</div>';
      document.getElementById('btnViewAllAlerts').addEventListener('click', function () {
        SIMCRA.layout.showAlertsModal(state.alerts);
      });
    } else {
      alertsEl.innerHTML = '';
    }

    // 2. Tarjetas KPI (Sección 2.2)
    const cisterns = SIMCRA.metrics.getLatestCisternLevels(snap.cisternas, snap.lecturas, settings);
    const capTotal = cisterns.reduce(function (s, c) { return s + (Number(c.capacidad) || 0); }, 0);
    const dispTotal = cisterns.reduce(function (s, c) { return s + (Number(c.litrosDisponibles) || 0); }, 0);
    const pctGlobal = capTotal > 0 ? Math.round((dispTotal / capTotal) * 100) : 0;

    const kpis = [
      {
        tone: '',
        label: 'Consumo Promedio Diario',
        icon: '💧',
        value: SIMCRA.ui.fmtLiters(m.consumoPromedioDiario),
        foot: 'Total periodo: ' + SIMCRA.ui.fmtLiters(m.totalLitros)
      },
      {
        tone: 'eco',
        label: 'Litros por Alumno / Día',
        icon: '🎓',
        value: SIMCRA.ui.fmtNumber(m.litrosPorAlumnoDia, 2) + ' L',
        foot: 'Base ' + SIMCRA.ui.fmtNumber(m.alumnos) + ' alumnos (' + SIMCRA.ui.fmtNumber(m.litrosPorAlumnoPeriodo, 1) + ' L/mes)'
      },
      {
        tone: pctGlobal <= 35 ? 'danger' : 'navy',
        label: 'Disponibilidad Cisternas',
        icon: '🛢️',
        value: pctGlobal + '%',
        foot: SIMCRA.ui.fmtLiters(dispTotal) + ' de ' + SIMCRA.ui.fmtLiters(capTotal)
      },
      {
        tone: 'warning',
        label: 'Gasto en Pipas (' + m.numPipas + ')',
        icon: '🚛',
        value: SIMCRA.ui.fmtCurrency(m.gastoPipas),
        foot: SIMCRA.ui.fmtLiters(m.litrosPipas) + ' abastecidos'
      },
      {
        tone: m.fugasPendientes > 0 ? 'danger' : 'eco',
        label: 'Fugas Reportadas',
        icon: '🚨',
        value: String(m.numFugas),
        foot: m.fugasPendientes + ' activas · Atención prom.: ' + SIMCRA.ui.fmtHours(m.tiempoPromedioAtencionHoras)
      },
      {
        tone: impact.reduccionPct >= 0 ? 'eco' : 'danger',
        label: 'Impacto vs Línea Base',
        icon: '🌱',
        value: (impact.reduccionPct >= 0 ? '-' : '+') + Math.abs(impact.reduccionPct) + '%',
        foot: 'Ahorro en pipas: ' + SIMCRA.ui.fmtCurrency(Math.max(0, impact.ahorroPesos))
      }
    ];

    document.getElementById('dashKpiGrid').innerHTML = kpis.map(function (k) {
      return (
        '<article class="kpi-card ' + k.tone + '">' +
        '  <div class="kpi-top">' +
        '    <span class="kpi-label">' + SIMCRA.ui.esc(k.label) + '</span>' +
        '    <span class="kpi-icon">' + k.icon + '</span>' +
        '  </div>' +
        '  <div class="kpi-value">' + SIMCRA.ui.esc(k.value) + '</div>' +
        '  <div class="kpi-foot">' + SIMCRA.ui.esc(k.foot) + '</div>' +
        '</article>'
      );
    }).join('');

    // 3. Visualizador de Cisternas
    document.getElementById('dashCisternGrid').innerHTML = cisterns.map(function (c) {
      const pct = c.nivel !== null ? c.nivel : 0;
      const badgeClass = c.statusClass === 'critical' ? 'badge-danger' : (c.statusClass === 'low' ? 'badge-warning' : 'badge-eco');
      return (
        '<div class="cistern-card">' +
        '  <div class="cistern-tank">' +
        '    <div class="cistern-fill ' + c.statusClass + '" style="height:' + pct + '%;"></div>' +
        '    <div class="cistern-pct">' + (c.nivel !== null ? pct + '%' : 'N/D') + '</div>' +
        '  </div>' +
        '  <div class="cistern-info">' +
        '    <h3>' + SIMCRA.ui.esc(c.nombre) + '</h3>' +
        '    <div class="cistern-meta">' + SIMCRA.ui.esc(c.ubicacion) + '</div>' +
        '    <div class="small fw-600 tabular-nums mb-1">' +
               SIMCRA.ui.fmtLiters(c.litrosDisponibles) + ' / ' + SIMCRA.ui.fmtLiters(c.capacidad) +
        '    </div>' +
        '    <div class="flex items-center justify-between gap-1 flex-wrap">' +
        '      <span class="badge ' + badgeClass + '">' + SIMCRA.ui.esc(c.statusLabel) + '</span>' +
        '      <span class="xs text-muted">' + SIMCRA.ui.fmtDateTime(c.ultimaFecha) + '</span>' +
        '    </div>' +
        '  </div>' +
        '</div>'
      );
    }).join('');

    // 4. Gráfica de tendencia diaria (RF-14)
    const consumosPeriodo = (snap.consumos || [])
      .filter(function (c) { return (c.periodo || String(c.fecha).slice(0, 7)) === period; })
      .sort(function (a, b) { return String(a.fecha).localeCompare(String(b.fecha)); });

    const umbral = Math.round(
      (Number(settings.consumo_diario_esperado) || 15500) *
      (1 + (Number(settings.alerta_consumo_porcentaje) || 25) / 100)
    );
    document.getElementById('dashThresholdBadge').textContent = 'Umbral alerta: ' + SIMCRA.ui.fmtLiters(umbral);

    SIMCRA.charts.drawLineChart(document.getElementById('chartConsumoDiario'), {
      labels: consumosPeriodo.map(function (c) { return String(c.fecha).slice(5); }),
      values: consumosPeriodo.map(function (c) { return Number(c.litros) || 0; }),
      threshold: umbral,
      thresholdLabel: 'Alerta (' + SIMCRA.ui.fmtLiters(umbral) + ')',
      color: '#0284c7',
      unit: 'L'
    });

    // 5. Gráfica comparativa Antes vs Después (HU-12)
    SIMCRA.charts.drawBarChart(document.getElementById('chartComparativa'), {
      labels: ['Consumo Prom./Día (L)', 'Gasto Pipas (MXN)'],
      datasets: [
        {
          label: 'Línea Base',
          color: '#94a3b8',
          values: [impact.antes.consumoPromedioDiario, impact.antes.gastoPipas]
        },
        {
          label: 'Actual',
          color: '#059669',
          values: [impact.despues.consumoPromedioDiario, impact.despues.gastoPipas]
        }
      ],
      unit: ''
    });

    // 6. Tabla de fugas activas
    const activas = (snap.fugas || [])
      .filter(function (f) { return f.estado !== 'Atendida'; })
      .sort(function (a, b) { return String(b.fecha_reporte).localeCompare(String(a.fecha_reporte)); })
      .slice(0, 6);

    const leaksBody = document.getElementById('dashLeaksBody');
    if (!activas.length) {
      leaksBody.innerHTML = '<tr><td colspan="5" class="empty-state">No hay fugas pendientes actualmente.</td></tr>';
    } else {
      leaksBody.innerHTML = activas.map(function (f) {
        return (
          '<tr>' +
          '  <td class="font-mono fw-600">' + SIMCRA.ui.esc(f.folio) + '</td>' +
          '  <td>' + SIMCRA.ui.esc(f.ubicacion) + '</td>' +
          '  <td>' + SIMCRA.ui.priorityBadge(f.prioridad) + '</td>' +
          '  <td>' + SIMCRA.ui.leakStatusBadge(f.estado) + '</td>' +
          '  <td class="small text-muted">' + SIMCRA.ui.fmtDateTime(f.fecha_reporte) + '</td>' +
          '</tr>'
        );
      }).join('');
    }

    // 7. Metas activas (RF-18)
    const goalsBox = document.getElementById('dashGoalsBox');
    const metas = snap.metas || [];
    if (!metas.length) {
      goalsBox.innerHTML = '<div class="empty-state">Aún no se han configurado metas de reducción.</div>';
    } else {
      goalsBox.innerHTML = metas.map(function (meta) {
        const st = SIMCRA.metrics.getGoalStatus(meta, snap);
        const pctWidth = Math.min(100, st.porcentajeUsoObjetivo || 0);
        const barTone = st.actualDiario === 0 ? '' : (st.cumplido ? 'eco' : 'danger');
        return (
          '<div class="mb-2" style="padding-bottom:.85rem;border-bottom:1px solid var(--border-color);">' +
          '  <div class="flex items-center justify-between gap-1 mb-1">' +
          '    <strong>' + SIMCRA.ui.esc(SIMCRA.ui.fmtPeriod(meta.periodo)) + ' · Meta -' + meta.porcentaje_reduccion + '%</strong>' +
          '    <span class="badge ' + (st.actualDiario === 0 ? 'badge-neutral' : (st.cumplido ? 'badge-eco' : 'badge-danger')) + '">' +
                 (st.actualDiario === 0 ? 'Próximo periodo' : (st.cumplido ? 'En meta' : 'Por encima')) +
          '    </span>' +
          '  </div>' +
          '  <div class="small text-secondary mb-1">' +
               'Objetivo diario: <strong>' + SIMCRA.ui.fmtLiters(st.objetivoDiario) + '</strong> · ' +
               'Promedio real: <strong>' + (st.actualDiario ? SIMCRA.ui.fmtLiters(st.actualDiario) : 'Sin datos') + '</strong>' +
          '  </div>' +
          '  <div class="progress-track"><div class="progress-bar ' + barTone + '" style="width:' + pctWidth + '%;"></div></div>' +
          '</div>'
        );
      }).join('');
    }
  }

  document.addEventListener('DOMContentLoaded', async function () {
    const ctx = await SIMCRA.layout.mount({
      pageKey: 'dashboard',
      title: 'Dashboard de Monitoreo',
      subtitle: 'Indicadores en tiempo real del consumo y disponibilidad de agua'
    });
    if (!ctx) return;

    state.snapshot = ctx.snapshot;
    state.alerts = ctx.alerts;

    // Ocultar acceso directo de consumo si el rol no tiene permiso de registro
    if (!SIMCRA.auth.can('recordConsumption')) {
      const btnC = document.getElementById('btnQuickConsumo');
      if (btnC) btnC.classList.add('hidden');
    }
    if (!SIMCRA.auth.can('reportLeak')) {
      const btnF = document.getElementById('btnQuickFuga');
      if (btnF) btnF.classList.add('hidden');
    }

    const periods = SIMCRA.metrics.getAvailablePeriods(state.snapshot);
    const defaultPeriod = state.snapshot.settings.periodo_actual || periods[periods.length - 1] || '2026-11';
    state.selectedPeriod = periods.indexOf(defaultPeriod) !== -1 ? defaultPeriod : (periods[periods.length - 1] || defaultPeriod);

    const select = document.getElementById('dashPeriodSelect');
    select.innerHTML = periods.slice().reverse().map(function (p) {
      return '<option value="' + SIMCRA.ui.esc(p) + '"' + (p === state.selectedPeriod ? ' selected' : '') + '>' + SIMCRA.ui.esc(SIMCRA.ui.fmtPeriod(p)) + '</option>';
    }).join('');

    select.addEventListener('change', function () {
      state.selectedPeriod = select.value;
      renderDashboard();
    });

    renderDashboard();
    window.addEventListener('resize', renderDashboard);
  });
})();
