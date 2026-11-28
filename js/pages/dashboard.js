/* ==========================================================================
   Gota-0 - Controlador del Dashboard + Mapa Hidráulico en Vivo
   2 Cisternas (50,000 L y 35,000 L) + 8 Tinacos (1,200 L en 4 Edificios)
   ========================================================================== */

(function () {
  'use strict';

  let state = {
    snapshot: null,
    alerts: [],
    selectedPeriod: '',
    simActive: false,
    simTimer: null,
    simOffsets: {}
  };

  function getEffectiveLevel(dep) {
    const base = dep.nivel !== null ? Number(dep.nivel) : 0;
    const offset = state.simActive ? (state.simOffsets[dep.id_cisterna] || 0) : 0;
    return Math.max(5, Math.min(100, Math.round(base + offset)));
  }

  function classifyLevel(pct, settings) {
    const crit = Number(settings.alerta_nivel_critico) || 25;
    const prev = Number(settings.alerta_nivel_preventivo) || 35;
    if (pct <= crit) return { cls: 'critical', label: 'Crítico', badge: 'badge-danger' };
    if (pct <= prev) return { cls: 'low', label: 'Preventivo', badge: 'badge-warning' };
    return { cls: 'normal', label: 'Óptimo', badge: 'badge-eco' };
  }

  function renderHydraulicMap() {
    const snap = state.snapshot;
    const settings = snap.settings;
    const hydro = SIMCRA.metrics.getHydraulicSummary(snap);

    // Recalcular totales con posibles variaciones de simulación en vivo
    let totalDisp = 0;
    hydro.all.forEach(function (d) {
      const pct = getEffectiveLevel(d);
      totalDisp += Math.round((Number(d.capacidad) * pct) / 100);
    });
    const totalPct = hydro.capTotal > 0 ? Math.round((totalDisp / hydro.capTotal) * 100) : 0;

    const pillTotal = document.getElementById('pillTotalAgua');
    pillTotal.textContent = 'Disponible: ' + SIMCRA.ui.fmtLiters(totalDisp) + ' / ' + SIMCRA.ui.fmtLiters(hydro.capTotal) + ' (' + totalPct + '%)';

    const pillFlujo = document.getElementById('pillFlujoVivo');
    if (state.simActive) {
      const flow = (16 + Math.random() * 9.5).toFixed(1);
      pillFlujo.textContent = '🟢 Telemetría viva · ' + flow + ' L/min';
      pillFlujo.classList.add('live');
    } else {
      pillFlujo.textContent = 'Flujo prom.: ' + ((SIMCRA.metrics.getPeriodMetrics(snap, state.selectedPeriod).consumoPromedioDiario || 15000) / 720).toFixed(1) + ' L/min';
      pillFlujo.classList.remove('live');
    }

    // 1. Renderizar las 2 Cisternas (50,000 L y 35,000 L)
    document.getElementById('mapCisternsStage').innerHTML = hydro.cisternas.map(function (c, idx) {
      const pct = getEffectiveLevel(c);
      const st = classifyLevel(pct, settings);
      const litros = Math.round((Number(c.capacidad) * pct) / 100);
      const pumpText = idx === 0 ? 'Bomba 1: Activa → Edif. A y B' : 'Bomba 2: Activa → Edif. C y D';

      return (
        '<div class="hc-cistern-box ' + (st.cls === 'critical' ? 'critical' : '') + '" data-inspect-dep="' + c.id_cisterna + '" title="Clic para inspeccionar depósito">' +
        '  <div class="hc-tank-lg">' +
        '    <div class="hc-wave ' + st.cls + '" style="height:' + pct + '%;"></div>' +
        '    <div class="hc-tank-pct">' + pct + '%</div>' +
        '  </div>' +
        '  <div class="hc-tank-meta">' +
        '    <div class="flex items-center justify-between gap-1 flex-wrap">' +
        '      <h3 class="hc-tank-name">' + SIMCRA.ui.esc(c.nombre) + '</h3>' +
        '      <span class="badge ' + st.badge + '">' + SIMCRA.ui.esc(st.label) + '</span>' +
        '    </div>' +
        '    <div class="hc-tank-loc">' + SIMCRA.ui.esc(c.ubicacion) + '</div>' +
        '    <div class="hc-tank-liters">' + SIMCRA.ui.fmtLiters(litros) + ' <span style="font-size:.78rem;color:#93c5fd;font-weight:500;">/ ' + SIMCRA.ui.fmtLiters(c.capacidad) + '</span></div>' +
        '    <div class="hc-pump-row">' +
        '      <span>⚙️ ' + pumpText + '</span>' +
        '      <span>· Lectura: ' + SIMCRA.ui.fmtDateTime(c.ultimaFecha) + '</span>' +
        '    </div>' +
        '  </div>' +
        '</div>'
      );
    }).join('');

    // 2. Renderizar los 4 Edificios con sus 2 Tinacos de 1,200 L cada uno (8 Tinacos en total)
    document.getElementById('mapBuildingsGrid').innerHTML = hydro.edificios.map(function (ed) {
      const hasLeak = ed.fugasActivas.length > 0;
      let edDisp = 0;

      const tinacosHtml = ed.tinacos.map(function (t) {
        const pct = getEffectiveLevel(t);
        const st = classifyLevel(pct, settings);
        const lit = Math.round((Number(t.capacidad) * pct) / 100);
        edDisp += lit;
        return (
          '<div class="tinaco-unit" data-inspect-dep="' + t.id_cisterna + '" title="' + SIMCRA.ui.esc(t.ubicacion) + '">' +
          '  <div class="tinaco-cylinder">' +
          '    <div class="tinaco-fill ' + st.cls + '" style="height:' + pct + '%;"></div>' +
          '    <div class="tinaco-pct">' + pct + '%</div>' +
          '  </div>' +
          '  <div class="tinaco-name">' + SIMCRA.ui.esc(t.nombre) + '</div>' +
          '  <div class="tinaco-liters">' + SIMCRA.ui.fmtNumber(lit) + ' / ' + SIMCRA.ui.fmtNumber(t.capacidad) + ' L</div>' +
          '</div>'
        );
      }).join('');

      const statusPill = hasLeak
        ? '<button type="button" class="building-leak-pill" data-inspect-building="' + SIMCRA.ui.esc(ed.nombre) + '">🚨 ' + ed.fugasActivas.length + ' fuga</button>'
        : '<span class="building-ok-pill">✓ Normal</span>';

      return (
        '<article class="building-card' + (hasLeak ? ' has-leak' : '') + '">' +
        '  <div class="building-head">' +
        '    <span class="building-name">🏫 ' + SIMCRA.ui.esc(ed.nombre) + '</span>' +
             statusPill +
        '  </div>' +
        '  <div class="tinacos-pair">' + tinacosHtml + '</div>' +
        '  <div class="building-foot">' +
        '    <span>2 tinacos · ' + SIMCRA.ui.fmtLiters(ed.capacidad) + '</span>' +
        '    <strong>' + SIMCRA.ui.fmtLiters(edDisp) + '</strong>' +
        '  </div>' +
        '</article>'
      );
    }).join('');
  }

  function renderDashboard() {
    const snap = state.snapshot;
    const period = state.selectedPeriod;
    const settings = snap.settings;
    const m = SIMCRA.metrics.getPeriodMetrics(snap, period);
    const impact = SIMCRA.metrics.getImpactComparison(snap);
    const hydro = SIMCRA.metrics.getHydraulicSummary(snap);

    document.getElementById('dashPeriodSubtitle').textContent =
      'Periodo ' + SIMCRA.ui.fmtPeriod(period) +
      ' · 2 Cisternas (85,000 L) + 8 Tinacos (9,600 L) · ' +
      SIMCRA.ui.fmtNumber(settings.poblacion_alumnos) + ' alumnos';

    // 1. Ticker compacto de alertas
    const stripEl = document.getElementById('dashAlertsStrip');
    if (state.alerts.length) {
      const top = state.alerts[0];
      stripEl.innerHTML =
        '<div class="alert-strip">' +
        '  <div class="alert-strip-left">' +
        '    <span class="alert-pulse-dot"></span>' +
        '    <div class="small"><strong>' + state.alerts.length + ' alertas activas:</strong> ' +
             SIMCRA.ui.esc(top.titulo) + ' — <span class="text-secondary">' + SIMCRA.ui.esc(top.descripcion) + '</span></div>' +
        '  </div>' +
        '  <button type="button" class="btn btn-danger btn-sm no-print" id="btnViewAllAlerts">Ver todas (' + state.alerts.length + ')</button>' +
        '</div>';
      document.getElementById('btnViewAllAlerts').addEventListener('click', function () {
        SIMCRA.layout.showAlertsModal(state.alerts);
      });
    } else {
      stripEl.innerHTML = '';
    }

    // 2. Mapa Hidráulico en Vivo
    renderHydraulicMap();

    // 3. 6 KPIs balanceados (3x2)
    const kpis = [
      {
        tone: '',
        label: 'Consumo Promedio Diario',
        icon: '💧',
        value: SIMCRA.ui.fmtLiters(m.consumoPromedioDiario),
        foot: 'Acumulado periodo: ' + SIMCRA.ui.fmtLiters(m.totalLitros)
      },
      {
        tone: 'eco',
        label: 'Consumo por Alumno / Día',
        icon: '🎓',
        value: SIMCRA.ui.fmtNumber(m.litrosPorAlumnoDia, 2) + ' L',
        foot: 'Población: ' + SIMCRA.ui.fmtNumber(m.alumnos) + ' alumnos'
      },
      {
        tone: hydro.pctTotal <= 35 ? 'danger' : 'navy',
        label: 'Almacenamiento Total (10 Depósitos)',
        icon: '🛢️',
        value: hydro.pctTotal + '%',
        foot: SIMCRA.ui.fmtLiters(hydro.dispTotal) + ' de ' + SIMCRA.ui.fmtLiters(hydro.capTotal) + ' (2 cisternas + 8 tinacos)'
      },
      {
        tone: 'danger',
        label: 'Litros Desperdiciados (Fugas)',
        icon: '🚿',
        value: SIMCRA.ui.fmtLiters(m.litrosDesperdiciados),
        foot: m.fugasPendientes + ' fugas activas · Atención prom.: ' + SIMCRA.ui.fmtHours(m.tiempoPromedioAtencionHoras)
      },
      {
        tone: 'warning',
        label: 'Pipas y Gasto Mensual (' + m.numPipas + ')',
        icon: '🚛',
        value: SIMCRA.ui.fmtCurrency(m.gastoPipas),
        foot: SIMCRA.ui.fmtLiters(m.litrosPipas) + ' comprados externamente'
      },
      {
        tone: impact.reduccionPct >= 0 ? 'eco' : 'danger',
        label: 'Impacto Antes vs Después',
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

    // 4. Gráfica 1: Tendencia diaria con umbral RF-13
    const consumosPeriodo = (snap.consumos || [])
      .filter(function (c) { return (c.periodo || String(c.fecha).slice(0, 7)) === period; })
      .sort(function (a, b) { return String(a.fecha).localeCompare(String(b.fecha)); });

    const umbral = Math.round(
      (Number(settings.consumo_diario_esperado) || 15500) *
      (1 + (Number(settings.alerta_consumo_porcentaje) || 25) / 100)
    );
    document.getElementById('dashThresholdBadge').textContent = 'Umbral: ' + SIMCRA.ui.fmtLiters(umbral);

    SIMCRA.charts.drawLineChart(document.getElementById('chartConsumoDiario'), {
      labels: consumosPeriodo.map(function (c) { return String(c.fecha).slice(5); }),
      values: consumosPeriodo.map(function (c) { return Number(c.litros) || 0; }),
      threshold: umbral,
      thresholdLabel: 'Alerta RF-13',
      color: '#0284c7',
      unit: 'L'
    });

    // 5. Gráfica 2: Dona de Litros Desperdiciados vs Uso Efectivo vs Ahorro
    const usoEfectivo = Math.max(0, m.totalLitros - m.litrosDesperdiciados);
    const ahorroMensual = Math.max(0, impact.ahorroDiarioLitros * Math.max(1, m.registrosConsumo));
    const wastePct = m.totalLitros > 0 ? ((m.litrosDesperdiciados / m.totalLitros) * 100).toFixed(1) : '0.0';

    SIMCRA.charts.drawDonutChart(document.getElementById('chartDonutAgua'), {
      segments: [
        { label: 'Uso escolar efectivo', value: usoEfectivo, color: '#0284c7' },
        { label: 'Desperdicio por fugas', value: m.litrosDesperdiciados, color: '#dc2626' },
        { label: 'Ahorro vs Línea Base', value: ahorroMensual, color: '#059669' }
      ],
      centerValue: wastePct + '%',
      centerLabel: 'Desperdicio est.'
    });

    document.getElementById('donutLegend').innerHTML =
      '<span class="legend-item"><span class="legend-swatch" style="background:#0284c7;"></span>Uso efectivo (' + SIMCRA.ui.fmtLiters(usoEfectivo) + ')</span>' +
      '<span class="legend-item"><span class="legend-swatch" style="background:#dc2626;"></span>Desperdicio fugas (' + SIMCRA.ui.fmtLiters(m.litrosDesperdiciados) + ')</span>' +
      '<span class="legend-item"><span class="legend-swatch" style="background:#059669;"></span>Ahorro periodo (' + SIMCRA.ui.fmtLiters(ahorroMensual) + ')</span>';

    // 6. Gráfica 3: Comparativa Antes vs Después
    SIMCRA.charts.drawBarChart(document.getElementById('chartComparativa'), {
      labels: ['Consumo/Día (L)', 'Gasto Pipas ($)', 'Desperdicio (L)'],
      datasets: [
        {
          label: 'Antes',
          color: '#94a3b8',
          values: [impact.antes.consumoPromedioDiario, impact.antes.gastoPipas, impact.antes.litrosDesperdiciados]
        },
        {
          label: 'Después',
          color: '#059669',
          values: [impact.despues.consumoPromedioDiario, impact.despues.gastoPipas, impact.despues.litrosDesperdiciados]
        }
      ],
      unit: ''
    });

    // 7. Fugas activas
    const activas = (snap.fugas || [])
      .filter(function (f) { return f.estado !== 'Atendida'; })
      .sort(function (a, b) { return String(b.fecha_reporte).localeCompare(String(a.fecha_reporte)); });

    const leaksBody = document.getElementById('dashLeaksBody');
    if (!activas.length) {
      leaksBody.innerHTML = '<tr><td colspan="5" class="empty-state">No hay fugas activas actualmente.</td></tr>';
    } else {
      leaksBody.innerHTML = activas.map(function (f) {
        return (
          '<tr>' +
          '  <td class="font-mono fw-600">' + SIMCRA.ui.esc(f.folio) + '</td>' +
          '  <td>' + SIMCRA.ui.esc(f.ubicacion) + '</td>' +
          '  <td>' + SIMCRA.ui.priorityBadge(f.prioridad) + '</td>' +
          '  <td class="text-right tabular-nums text-danger fw-600">' + SIMCRA.ui.fmtLiters(f.litros_desperdiciados_est || 350) + '</td>' +
          '  <td>' + SIMCRA.ui.leakStatusBadge(f.estado) + '</td>' +
          '</tr>'
        );
      }).join('');
    }

    // 8. Metas
    const goalsBox = document.getElementById('dashGoalsBox');
    const metas = snap.metas || [];
    goalsBox.innerHTML = metas.map(function (meta) {
      const st = SIMCRA.metrics.getGoalStatus(meta, snap);
      const pctWidth = Math.min(100, st.porcentajeUsoObjetivo || 0);
      const barTone = st.actualDiario === 0 ? '' : (st.cumplido ? 'eco' : 'danger');
      return (
        '<div class="mb-2" style="padding-bottom:.8rem;border-bottom:1px solid var(--border-color);">' +
        '  <div class="flex items-center justify-between gap-1 mb-1">' +
        '    <strong>' + SIMCRA.ui.esc(SIMCRA.ui.fmtPeriod(meta.periodo)) + ' · Meta -' + meta.porcentaje_reduccion + '%</strong>' +
        '    <span class="badge ' + (st.actualDiario === 0 ? 'badge-neutral' : (st.cumplido ? 'badge-eco' : 'badge-danger')) + '">' +
               (st.actualDiario === 0 ? 'Programada' : (st.cumplido ? 'En meta' : 'Por encima')) +
        '    </span>' +
        '  </div>' +
        '  <div class="small text-secondary mb-1">Objetivo: <strong>' + SIMCRA.ui.fmtLiters(st.objetivoDiario) + '/día</strong> · Real: <strong>' + (st.actualDiario ? SIMCRA.ui.fmtLiters(st.actualDiario) : 'Sin datos') + '</strong></div>' +
        '  <div class="progress-track"><div class="progress-bar ' + barTone + '" style="width:' + pctWidth + '%;"></div></div>' +
        '</div>'
      );
    }).join('');

    // 9. Diagrama de arquitectura del sistema (Esquema inferior PDF)
    const isPg = SIMCRA.repo.isApiMode();
    document.getElementById('archStatusBadge').textContent = isPg ? 'PostgreSQL + API Activos' : 'Frontend Local + Listo para PostgreSQL';
    document.getElementById('archFlowBox').innerHTML =
      '<div class="arch-node active"><div class="arch-node-icon">👥</div><div class="arch-node-title">Usuarios (7 roles)</div><div class="arch-node-sub">Dirección, Manto., Alumnos</div></div>' +
      '<span class="arch-arrow">→</span>' +
      '<div class="arch-node active"><div class="arch-node-icon">💻</div><div class="arch-node-title">Frontend Gota-0</div><div class="arch-node-sub">HTML5 · CSS3 · JS</div></div>' +
      '<span class="arch-arrow">→</span>' +
      '<div class="arch-node ' + (isPg ? 'eco' : '') + '"><div class="arch-node-icon">🔌</div><div class="arch-node-title">API REST</div><div class="arch-node-sub">HTTP/HTTPS · /api/*</div></div>' +
      '<span class="arch-arrow">→</span>' +
      '<div class="arch-node ' + (isPg ? 'eco' : '') + '"><div class="arch-node-icon">⚙️</div><div class="arch-node-title">Backend Node.js</div><div class="arch-node-sub">Express · Lógica y Alertas</div></div>' +
      '<span class="arch-arrow">→</span>' +
      '<div class="arch-node ' + (isPg ? 'eco' : '') + '"><div class="arch-node-icon">🐘</div><div class="arch-node-title">PostgreSQL</div><div class="arch-node-sub">10 tablas · DBeaver</div></div>' +
      '<span class="arch-arrow">←</span>' +
      '<div class="arch-node ' + (state.simActive ? 'eco' : '') + '"><div class="arch-node-icon">📡</div><div class="arch-node-title">Sensores (Etapa 2)</div><div class="arch-node-sub">' + (state.simActive ? 'Simulación activa' : 'Nivel y flujo IoT') + '</div></div>';
  }

  function inspectDeposit(id) {
    const hydro = SIMCRA.metrics.getHydraulicSummary(state.snapshot);
    const dep = hydro.all.find(function (d) { return Number(d.id_cisterna) === Number(id); });
    if (!dep) return;
    const pct = getEffectiveLevel(dep);
    const st = classifyLevel(pct, state.snapshot.settings);
    const lit = Math.round((Number(dep.capacidad) * pct) / 100);

    SIMCRA.ui.openModal({
      title: (dep.tipo === 'Tinaco' ? '🛢️ ' : '💧 ') + dep.nombre,
      bodyHtml:
        '<div class="grid grid-2 mb-2">' +
        '  <div class="tip-card"><div class="xs text-muted">Tipo / Zona</div><div class="fw-700">' + SIMCRA.ui.esc(dep.tipo || 'Cisterna') + ' · ' + SIMCRA.ui.esc(dep.edificio || 'General') + '</div></div>' +
        '  <div class="tip-card"><div class="xs text-muted">Nivel actual</div><div class="fw-700">' + pct + '% <span class="badge ' + st.badge + '">' + st.label + '</span></div></div>' +
        '  <div class="tip-card"><div class="xs text-muted">Volumen disponible</div><div class="fw-700 tabular-nums">' + SIMCRA.ui.fmtLiters(lit) + ' / ' + SIMCRA.ui.fmtLiters(dep.capacidad) + '</div></div>' +
        '  <div class="tip-card"><div class="xs text-muted">Última lectura</div><div class="fw-700">' + SIMCRA.ui.fmtDateTime(dep.ultimaFecha) + '</div></div>' +
        '</div>' +
        '<p class="small text-secondary mb-0"><strong>Ubicación:</strong> ' + SIMCRA.ui.esc(dep.ubicacion) + '</p>',
      footerHtml:
        '<a href="cisternas.html" class="btn btn-primary">Registrar nueva lectura</a>' +
        '<button type="button" class="btn btn-outline" id="simcraModalOk">Cerrar</button>'
    });
  }

  function inspectBuildingLeaks(edName) {
    const hydro = SIMCRA.metrics.getHydraulicSummary(state.snapshot);
    const ed = hydro.edificios.find(function (e) { return e.nombre === edName; });
    if (!ed) return;
    SIMCRA.ui.openModal({
      title: '🚨 Fugas activas en ' + ed.nombre,
      bodyHtml: ed.fugasActivas.map(function (f) {
        return (
          '<div class="alert-item danger">' +
          '  <div>' +
          '    <div class="alert-item-title">' + SIMCRA.ui.esc(f.folio) + ' · ' + SIMCRA.ui.esc(f.ubicacion) + '</div>' +
          '    <div class="alert-item-desc">' + SIMCRA.ui.esc(f.descripcion) + '<br><strong>Desperdicio est.:</strong> ' + SIMCRA.ui.fmtLiters(f.litros_desperdiciados_est || 350) + ' · <strong>Estado:</strong> ' + SIMCRA.ui.esc(f.estado) + '</div>' +
          '  </div>' +
          '</div>'
        );
      }).join(''),
      footerHtml:
        '<a href="fugas.html" class="btn btn-danger">Ir a seguimiento de fugas</a>' +
        '<button type="button" class="btn btn-outline" id="simcraModalOk">Cerrar</button>'
    });
  }

  function toggleSensorSimulation() {
    const btn = document.getElementById('btnToggleSensors');
    state.simActive = !state.simActive;
    if (state.simActive) {
      btn.classList.add('active');
      btn.textContent = '🟢 Sensores en Vivo (Detener)';
      const tick = function () {
        (state.snapshot.cisternas || []).forEach(function (c) {
          const cur = state.simOffsets[c.id_cisterna] || 0;
          const delta = Math.round((Math.random() - 0.52) * 4);
          state.simOffsets[c.id_cisterna] = Math.max(-8, Math.min(8, cur + delta));
        });
        renderHydraulicMap();
      };
      tick();
      state.simTimer = setInterval(tick, 2200);
      SIMCRA.ui.toast('Simulación de sensores de nivel y flujo (Etapa 2) activada.', 'info');
    } else {
      btn.classList.remove('active');
      btn.textContent = '📡 Simular Sensores (Etapa 2)';
      clearInterval(state.simTimer);
      state.simTimer = null;
      state.simOffsets = {};
      renderHydraulicMap();
    }
    renderDashboard();
  }

  document.addEventListener('DOMContentLoaded', async function () {
    const ctx = await SIMCRA.layout.mount({
      pageKey: 'dashboard',
      title: 'Dashboard de Monitoreo',
      subtitle: 'Mapa hidráulico en vivo, indicadores de consumo y control de agua escolar'
    });
    if (!ctx) return;

    state.snapshot = ctx.snapshot;
    state.alerts = ctx.alerts;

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

    document.getElementById('btnToggleSensors').addEventListener('click', toggleSensorSimulation);

    document.getElementById('mapCisternsStage').addEventListener('click', function (ev) {
      const card = ev.target.closest('[data-inspect-dep]');
      if (card) inspectDeposit(card.getAttribute('data-inspect-dep'));
    });

    document.getElementById('mapBuildingsGrid').addEventListener('click', function (ev) {
      const leakBtn = ev.target.closest('[data-inspect-building]');
      if (leakBtn) {
        inspectBuildingLeaks(leakBtn.getAttribute('data-inspect-building'));
        return;
      }
      const tinaco = ev.target.closest('[data-inspect-dep]');
      if (tinaco) inspectDeposit(tinaco.getAttribute('data-inspect-dep'));
    });

    renderDashboard();
    window.addEventListener('resize', renderDashboard);
  });
})();
