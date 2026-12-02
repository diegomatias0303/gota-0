/* ==========================================================================
   Gota-0 - Dashboard Retro 2000s / XP (Secciones Separadas + Dato Primero)
   Sin muros de texto a primera vista: clic en cualquier dato/% abre detalle
   ========================================================================== */

(function () {
  'use strict';

  let state = {
    snapshot: null,
    alerts: [],
    selectedPeriod: '',
    simActive: false,
    simTimer: null,
    simOffsets: {},
    tabs: null
  };

  function getEffectiveLevel(dep) {
    const base = dep.nivel !== null ? Number(dep.nivel) : 0;
    const offset = state.simActive ? (state.simOffsets[dep.id_cisterna] || 0) : 0;
    return Math.max(5, Math.min(100, Math.round(base + offset)));
  }

  function classifyLevel(pct, settings) {
    const crit = Number(settings.alerta_nivel_critico) || 25;
    const prev = Number(settings.alerta_nivel_preventivo) || 35;
    if (pct <= crit) return { cls: 'critical', label: 'CRÍTICO', badge: 'badge-danger' };
    if (pct <= prev) return { cls: 'low', label: 'PREVENTIVO', badge: 'badge-warning' };
    return { cls: 'normal', label: 'ÓPTIMO', badge: 'badge-eco' };
  }

  function renderHydraulicMap() {
    const snap = state.snapshot;
    const settings = snap.settings;
    const hydro = SIMCRA.metrics.getHydraulicSummary(snap);

    let totalDisp = 0;
    hydro.all.forEach(function (d) {
      const pct = getEffectiveLevel(d);
      totalDisp += Math.round((Number(d.capacidad) * pct) / 100);
    });
    const totalPct = hydro.capTotal > 0 ? Math.round((totalDisp / hydro.capTotal) * 100) : 0;

    document.getElementById('pillTotalAgua').textContent = totalPct + '% · ' + SIMCRA.ui.fmtLiters(totalDisp);

    const pillFlujo = document.getElementById('pillFlujoVivo');
    if (state.simActive) {
      const flow = (16 + Math.random() * 9.5).toFixed(1);
      pillFlujo.textContent = 'LIVE ' + flow + ' L/m';
      pillFlujo.classList.add('live');
    } else {
      const avgFlow = ((SIMCRA.metrics.getPeriodMetrics(snap, state.selectedPeriod).consumoPromedioDiario || 15000) / 720).toFixed(1);
      pillFlujo.textContent = avgFlow + ' L/m';
      pillFlujo.classList.remove('live');
    }

    // 1. Cisternas (solo % + nombre + estado; clic = expediente completo)
    document.getElementById('mapCisternsStage').innerHTML = hydro.cisternas.map(function (c) {
      const pct = getEffectiveLevel(c);
      const st = classifyLevel(pct, settings);
      const litros = Math.round((Number(c.capacidad) * pct) / 100);

      return (
        '<div class="hc-cistern-box ' + (st.cls === 'critical' ? 'critical' : '') + '" data-inspect-dep="' + c.id_cisterna + '" title="Clic para abrir expediente">' +
        '  <div class="hc-tank-lg">' +
        '    <div class="hc-wave ' + st.cls + '" style="height:' + pct + '%;"></div>' +
        '    <div class="hc-tank-pct">' + pct + '%</div>' +
        '  </div>' +
        '  <div class="hc-tank-meta">' +
        '    <h3 class="hc-tank-name">' + SIMCRA.ui.esc(c.nombre) + '</h3>' +
        '    <div class="hc-tank-liters">' + SIMCRA.ui.fmtLiters(litros) + '</div>' +
        '    <div><span class="badge ' + st.badge + '">' + st.label + '</span></div>' +
        '  </div>' +
        '</div>'
      );
    }).join('');

    // 2. Edificios y Tinacos (solo % + código; clic = expediente completo)
    document.getElementById('mapBuildingsGrid').innerHTML = hydro.edificios.map(function (ed) {
      const hasLeak = ed.fugasActivas.length > 0;
      let edDisp = 0;

      const tinacosHtml = ed.tinacos.map(function (t) {
        const pct = getEffectiveLevel(t);
        const st = classifyLevel(pct, settings);
        const lit = Math.round((Number(t.capacidad) * pct) / 100);
        edDisp += lit;
        const shortName = String(t.nombre || '').replace(/^Tinaco\s+/i, '');
        return (
          '<div class="tinaco-unit" data-inspect-dep="' + t.id_cisterna + '" title="Clic para abrir ' + SIMCRA.ui.esc(t.nombre) + '">' +
          '  <div class="tinaco-cylinder">' +
          '    <div class="tinaco-fill ' + st.cls + '" style="height:' + pct + '%;"></div>' +
          '    <div class="tinaco-pct">' + pct + '%</div>' +
          '  </div>' +
          '  <div class="tinaco-name">' + SIMCRA.ui.esc(shortName) + '</div>' +
          '</div>'
        );
      }).join('');

      const statusPill = hasLeak
        ? '<button type="button" class="building-leak-pill" data-inspect-building="' + SIMCRA.ui.esc(ed.nombre) + '">!' + ed.fugasActivas.length + ' FUGA</button>'
        : '<span class="building-ok-pill">OK</span>';

      const edPct = ed.capacidad > 0 ? Math.round((edDisp / ed.capacidad) * 100) : 0;

      return (
        '<article class="building-card' + (hasLeak ? ' has-leak' : '') + '">' +
        '  <div class="building-head">' +
        '    <span class="building-name">' + SIMCRA.ui.esc(ed.nombre) + '</span>' +
             statusPill +
        '  </div>' +
        '  <div class="tinacos-pair">' + (tinacosHtml || '<div class="xs text-muted">—</div>') + '</div>' +
        '  <div class="building-foot">' +
        '    <span>' + edPct + '%</span>' +
        '    <span>' + SIMCRA.ui.fmtLiters(edDisp) + '</span>' +
        '  </div>' +
        '</article>'
      );
    }).join('');
  }

  function renderCharts() {
    const snap = state.snapshot;
    if (!snap) return;
    const period = state.selectedPeriod;
    const settings = snap.settings;
    const m = SIMCRA.metrics.getPeriodMetrics(snap, period);
    const impact = SIMCRA.metrics.getImpactComparison(snap);

    const consumosPeriodo = (snap.consumos || [])
      .filter(function (c) { return (c.periodo || String(c.fecha).slice(0, 7)) === period; })
      .sort(function (a, b) { return String(a.fecha).localeCompare(String(b.fecha)); });

    const umbral = Math.round(
      (Number(settings.consumo_diario_esperado) || 15500) *
      (1 + (Number(settings.alerta_consumo_porcentaje) || 25) / 100)
    );
    document.getElementById('dashThresholdBadge').textContent = 'UMBRAL: ' + SIMCRA.ui.fmtLiters(umbral);

    SIMCRA.charts.drawLineChart(document.getElementById('chartConsumoDiario'), {
      labels: consumosPeriodo.map(function (c) { return String(c.fecha).slice(5); }),
      values: consumosPeriodo.map(function (c) { return Number(c.litros) || 0; }),
      threshold: umbral,
      thresholdLabel: 'RF-13',
      color: '#0054e3',
      unit: 'L'
    });

    const usoEfectivo = Math.max(0, m.totalLitros - m.litrosDesperdiciados);
    const ahorroMensual = Math.max(0, impact.ahorroDiarioLitros * Math.max(1, m.registrosConsumo));
    const wastePct = m.totalLitros > 0 ? ((m.litrosDesperdiciados / m.totalLitros) * 100).toFixed(1) : '0.0';

    SIMCRA.charts.drawDonutChart(document.getElementById('chartDonutAgua'), {
      segments: [
        { label: 'Uso efectivo', value: usoEfectivo, color: '#0054e3' },
        { label: 'Desperdicio', value: m.litrosDesperdiciados, color: '#cc2914' },
        { label: 'Ahorro', value: ahorroMensual, color: '#2f8e1a' }
      ],
      centerValue: wastePct + '%',
      centerLabel: 'DESPERDICIO'
    });

    document.getElementById('donutLegend').innerHTML =
      '<span class="legend-item"><span class="legend-swatch" style="background:#0054e3;"></span>Uso (' + SIMCRA.ui.fmtLiters(usoEfectivo) + ')</span>' +
      '<span class="legend-item"><span class="legend-swatch" style="background:#cc2914;"></span>Fugas (' + SIMCRA.ui.fmtLiters(m.litrosDesperdiciados) + ')</span>' +
      '<span class="legend-item"><span class="legend-swatch" style="background:#2f8e1a;"></span>Ahorro (' + SIMCRA.ui.fmtLiters(ahorroMensual) + ')</span>';

    SIMCRA.charts.drawBarChart(document.getElementById('chartComparativa'), {
      labels: ['Consumo/Día', 'Pipas ($)', 'Desperdicio'],
      datasets: [
        {
          label: 'Antes',
          color: '#7f9db9',
          values: [impact.antes.consumoPromedioDiario, impact.antes.gastoPipas, impact.antes.litrosDesperdiciados]
        },
        {
          label: 'Después',
          color: '#2f8e1a',
          values: [impact.despues.consumoPromedioDiario, impact.despues.gastoPipas, impact.despues.litrosDesperdiciados]
        }
      ],
      unit: ''
    });
  }

  function renderDashboard() {
    const snap = state.snapshot;
    const period = state.selectedPeriod;
    const settings = snap.settings;
    const m = SIMCRA.metrics.getPeriodMetrics(snap, period);
    const impact = SIMCRA.metrics.getImpactComparison(snap);
    const hydro = SIMCRA.metrics.getHydraulicSummary(snap);

    // 1. Franja compacta de alertas (solo cifras/etiquetas; clic = contenido completo)
    const stripEl = document.getElementById('dashAlertsStrip');
    if (state.alerts.length) {
      const pills = state.alerts.slice(0, 4).map(function (a, i) {
        const key = 'dash_alert_' + i;
        SIMCRA.ui.registerDetail(key, {
          title: a.tipo + ' · ' + a.titulo,
          bodyHtml: SIMCRA.ui.buildDetailBody(
            [
              { k: 'Categoría', v: a.tipo },
              { k: 'Severidad', v: a.severity.toUpperCase() }
            ],
            a.descripcion
          ),
          footerHtml:
            '<a class="btn btn-primary" href="' + SIMCRA.ui.esc(a.link) + '">Ir al módulo →</a>' +
            '<button type="button" class="btn btn-outline" id="simcraModalOk">Cerrar</button>'
        });
        const shortTag = a.shortMetric || (a.titulo.length > 22 ? a.titulo.slice(0, 22) + '…' : a.titulo);
        return '<button type="button" class="alert-pill-btn" data-detail-key="' + key + '">' + SIMCRA.ui.esc(shortTag) + '</button>';
      }).join('');

      stripEl.innerHTML =
        '<div class="alert-strip">' +
        '  <div class="alert-strip-left">' +
        '    <span class="alert-pulse-dot"></span>' +
        '    <strong class="font-mono">' + state.alerts.length + ' ALERTAS:</strong>' +
             pills +
        '  </div>' +
        '  <button type="button" class="btn btn-danger btn-sm no-print" id="btnViewAllAlerts">Abrir [' + state.alerts.length + ']</button>' +
        '</div>';
      document.getElementById('btnViewAllAlerts').addEventListener('click', function () {
        SIMCRA.layout.showAlertsModal(state.alerts);
      });
    } else {
      stripEl.innerHTML = '';
    }

    // 2. Mapa Hidráulico
    renderHydraulicMap();

    // 3. 6 Indicadores KPI (SOLO DATO O PORCENTAJE A PRIMERA VISTA)
    const kpiTiles = [
      SIMCRA.ui.renderDataTile({
        key: 'dash_kpi_consumo',
        label: 'Consumo / Día',
        value: SIMCRA.ui.fmtLiters(m.consumoPromedioDiario),
        modalTitle: 'Consumo Promedio Diario · ' + SIMCRA.ui.fmtPeriod(period),
        kv: [
          { k: 'Promedio diario', v: SIMCRA.ui.fmtLiters(m.consumoPromedioDiario) },
          { k: 'Acumulado periodo', v: SIMCRA.ui.fmtLiters(m.totalLitros) },
          { k: 'Días medidos', v: String(m.registrosConsumo) },
          { k: 'Referencia esperada', v: SIMCRA.ui.fmtLiters(settings.consumo_diario_esperado) }
        ],
        description: 'Promedio diario calculado sobre las lecturas de medidores registradas en ' + SIMCRA.ui.fmtPeriod(period) + '.'
      }),
      SIMCRA.ui.renderDataTile({
        key: 'dash_kpi_alumno',
        tone: 'eco',
        label: 'L / Alumno·Día',
        value: SIMCRA.ui.fmtNumber(m.litrosPorAlumnoDia, 2) + ' L',
        modalTitle: 'Indicador de Consumo por Alumno (RF-17)',
        kv: [
          { k: 'Litros/alumno/día', v: SIMCRA.ui.fmtNumber(m.litrosPorAlumnoDia, 2) + ' L' },
          { k: 'Litros/alumno/mes', v: SIMCRA.ui.fmtNumber(m.litrosPorAlumnoPeriodo, 1) + ' L' },
          { k: 'Población escolar', v: SIMCRA.ui.fmtNumber(m.alumnos) + ' alumnos' },
          { k: 'Línea base anterior', v: SIMCRA.ui.fmtNumber(impact.antes.litrosPorAlumnoDia, 2) + ' L' }
        ],
        description: 'Mide el consumo promedio diario dividido entre la matrícula oficial del CBTis No. 166 para evaluar hábitos de ahorro.'
      }),
      SIMCRA.ui.renderDataTile({
        key: 'dash_kpi_storage',
        tone: hydro.pctTotal <= 35 ? 'danger' : 'navy',
        label: 'Almacenamiento',
        value: hydro.pctTotal + '%',
        progressPct: hydro.pctTotal,
        progressTone: hydro.pctTotal <= 35 ? 'danger' : '',
        modalTitle: 'Almacenamiento Total del Plantel',
        kv: [
          { k: 'Nivel global', v: hydro.pctTotal + '%' },
          { k: 'Agua disponible', v: SIMCRA.ui.fmtLiters(hydro.dispTotal) },
          { k: 'Capacidad total', v: SIMCRA.ui.fmtLiters(hydro.capTotal) },
          { k: 'Infraestructura', v: hydro.cisternas.length + ' cisternas + ' + hydro.tinacos.length + ' tinacos' }
        ],
        description: 'Suma instantánea del agua disponible en las 2 cisternas subterráneas (50k/35k L) y los 8 tinacos de azotea (1,200 L c/u).',
        modalFooter: '<a href="cisternas.html#cisternas" class="btn btn-primary">Ver depósitos</a><button type="button" class="btn btn-outline" id="simcraModalOk">Cerrar</button>'
      }),
      SIMCRA.ui.renderDataTile({
        key: 'dash_kpi_waste',
        tone: 'danger',
        label: 'Desperdicio Fugas',
        value: SIMCRA.ui.fmtLiters(m.litrosDesperdiciados),
        modalTitle: 'Litros Desperdiciados Estimados por Fugas',
        kv: [
          { k: 'Desperdicio periodo', v: SIMCRA.ui.fmtLiters(m.litrosDesperdiciados) },
          { k: 'Fugas activas', v: String(m.fugasPendientes) },
          { k: 'Fugas atendidas', v: String(m.fugasAtendidas) },
          { k: 'Atención promedio', v: SIMCRA.ui.fmtHours(m.tiempoPromedioAtencionHoras) }
        ],
        description: 'Volumen estimado perdido por fugas registradas en el periodo seleccionado.',
        modalFooter: '<a href="fugas.html#activos" class="btn btn-danger">Ver reportes activos</a><button type="button" class="btn btn-outline" id="simcraModalOk">Cerrar</button>'
      }),
      SIMCRA.ui.renderDataTile({
        key: 'dash_kpi_pipas',
        tone: 'warning',
        label: 'Gasto Pipas',
        value: SIMCRA.ui.fmtCurrency(m.gastoPipas),
        modalTitle: 'Abastecimiento Externo en Pipas (HU-13)',
        kv: [
          { k: 'Gasto del periodo', v: SIMCRA.ui.fmtCurrency(m.gastoPipas) },
          { k: 'Pipas recibidas', v: String(m.numPipas) },
          { k: 'Litros abastecidos', v: SIMCRA.ui.fmtLiters(m.litrosPipas) },
          { k: 'Gasto por alumno', v: SIMCRA.ui.fmtCurrency(m.gastoPorAlumno) }
        ],
        description: 'Inversión económica destinada a la compra de pipas externas durante ' + SIMCRA.ui.fmtPeriod(period) + '.',
        modalFooter: '<a href="pipas.html#resumen" class="btn btn-primary">Ir a Pipas</a><button type="button" class="btn btn-outline" id="simcraModalOk">Cerrar</button>'
      }),
      SIMCRA.ui.renderDataTile({
        key: 'dash_kpi_impact',
        tone: impact.reduccionPct >= 0 ? 'eco' : 'danger',
        label: 'Reducción Total',
        value: (impact.reduccionPct >= 0 ? '-' : '+') + Math.abs(impact.reduccionPct) + '%',
        modalTitle: 'Evaluación Antes vs Después (Sección 17)',
        kv: [
          { k: 'Variación consumo', v: (impact.reduccionPct >= 0 ? '-' : '+') + Math.abs(impact.reduccionPct) + '%' },
          { k: 'Ahorro diario', v: SIMCRA.ui.fmtLiters(impact.ahorroDiarioLitros) },
          { k: 'Ahorro en pipas', v: SIMCRA.ui.fmtCurrency(Math.max(0, impact.ahorroPesos)) },
          { k: 'Proyección anual', v: SIMCRA.ui.fmtLiters(impact.ahorroAnualEstimadoLitros) }
        ],
        description: 'Comparación directa entre la línea base (' + SIMCRA.ui.fmtPeriod(impact.antes.periodo) + ') y el periodo actual (' + SIMCRA.ui.fmtPeriod(impact.despues.periodo) + ').',
        modalFooter: '<a href="metas-reportes.html#reporte" class="btn btn-eco">Ver reporte completo</a><button type="button" class="btn btn-outline" id="simcraModalOk">Cerrar</button>'
      })
    ];

    document.getElementById('dashKpiGrid').innerHTML = kpiTiles.join('');

    // 4. Gráficas
    if (!state.tabs || state.tabs.getActive() === 'graficas') {
      renderCharts();
    }

    // 5. Fugas activas (tabla compacta · clic abre detalle completo)
    const activas = (snap.fugas || [])
      .filter(function (f) { return f.estado !== 'Atendida'; })
      .sort(function (a, b) { return String(b.fecha_reporte).localeCompare(String(a.fecha_reporte)); });

    const tabBadge = document.getElementById('dashTabLeaksCount');
    if (tabBadge) tabBadge.textContent = String(activas.length);

    const leaksBody = document.getElementById('dashLeaksBody');
    if (!activas.length) {
      leaksBody.innerHTML = '<tr><td colspan="6" class="empty-state">Sin fugas activas.</td></tr>';
    } else {
      leaksBody.innerHTML = activas.map(function (f) {
        const key = 'dash_leak_' + f.id_fuga;
        const safeSrc = SIMCRA.ui.safePhotoSrc(f.fotografia);
        const photoExtra = safeSrc ? '<img src="' + SIMCRA.ui.esc(safeSrc) + '" alt="Evidencia" style="width:100%;border:2px solid #003c74;">' : '';
        SIMCRA.ui.registerDetail(key, {
          title: 'Reporte ' + f.folio + ' · ' + f.ubicacion,
          bodyHtml: SIMCRA.ui.buildDetailBody(
            [
              { k: 'Folio', v: f.folio },
              { k: 'Prioridad / Estado', v: f.prioridad + ' · ' + f.estado },
              { k: 'Reportó', v: f.usuario_reporta || 'Comunidad' },
              { k: 'Fecha reporte', v: SIMCRA.ui.fmtDateTime(f.fecha_reporte) },
              { k: 'Tipo', v: f.tipo || 'General' },
              { k: 'Desperdicio est.', v: SIMCRA.ui.fmtLiters(f.litros_desperdiciados_est || 350) }
            ],
            f.descripcion,
            photoExtra
          ),
          footerHtml: '<a href="fugas.html#activos" class="btn btn-danger">Gestionar fuga</a><button type="button" class="btn btn-outline" id="simcraModalOk">Cerrar</button>'
        });

        return (
          '<tr class="clickable-row" data-detail-key="' + key + '">' +
          '  <td class="font-mono fw-700">' + SIMCRA.ui.esc(f.folio) + '</td>' +
          '  <td>' + SIMCRA.ui.esc(f.ubicacion) + '</td>' +
          '  <td>' + SIMCRA.ui.priorityBadge(f.prioridad) + '</td>' +
          '  <td class="text-right font-mono text-danger fw-700">' + SIMCRA.ui.fmtLiters(f.litros_desperdiciados_est || 350) + '</td>' +
          '  <td>' + SIMCRA.ui.leakStatusBadge(f.estado) + '</td>' +
          '  <td class="no-print"><button type="button" class="btn btn-outline btn-sm" data-detail-key="' + key + '">Abrir</button></td>' +
          '</tr>'
        );
      }).join('');
    }

    // 6. Metas (solo fichas con porcentaje; clic = estrategia y litros)
    const goalsBox = document.getElementById('dashGoalsBox');
    const metas = snap.metas || [];
    goalsBox.innerHTML = metas.map(function (meta) {
      const st = SIMCRA.metrics.getGoalStatus(meta, snap);
      const pctWidth = Math.min(100, st.porcentajeUsoObjetivo || 0);
      const tone = st.actualDiario === 0 ? 'navy' : (st.cumplido ? 'eco' : 'danger');
      const statusTxt = st.actualDiario === 0 ? 'PROGRAMADA' : (st.cumplido ? 'EN META' : 'EXCEDIDA');
      return SIMCRA.ui.renderDataTile({
        key: 'dash_goal_' + meta.id_meta,
        tone: tone,
        label: SIMCRA.ui.fmtPeriod(meta.periodo),
        value: '-' + meta.porcentaje_reduccion + '%',
        progressPct: pctWidth,
        progressTone: tone === 'navy' ? '' : tone,
        badgeHtml: '<span class="badge ' + (tone === 'eco' ? 'badge-eco' : (tone === 'danger' ? 'badge-danger' : 'badge-neutral')) + '">' + statusTxt + '</span>',
        modalTitle: 'Meta Institucional · ' + SIMCRA.ui.fmtPeriod(meta.periodo),
        kv: [
          { k: 'Reducción objetivo', v: '-' + meta.porcentaje_reduccion + '%' },
          { k: 'Estado actual', v: statusTxt },
          { k: 'Objetivo diario', v: SIMCRA.ui.fmtLiters(st.objetivoDiario) + '/día' },
          { k: 'Consumo real', v: st.actualDiario ? SIMCRA.ui.fmtLiters(st.actualDiario) + '/día' : 'Sin mediciones' }
        ],
        description: meta.descripcion || 'Meta institucional de ahorro de agua del CBTis No. 166.',
        modalFooter: '<a href="metas-reportes.html#metas" class="btn btn-eco">Administrar metas</a><button type="button" class="btn btn-outline" id="simcraModalOk">Cerrar</button>'
      });
    }).join('');

    // 7. Arquitectura (nodos compactos con cifra · clic = ficha técnica completa)
    const isPg = SIMCRA.repo.isApiMode();
    document.getElementById('archStatusBadge').textContent = isPg ? 'POSTGRESQL ACTIVO' : 'LOCAL + LISTO PG';
    const nodes = [
      { key: 'arch_users', cls: 'active', title: 'Perfiles', stat: '7 ROLES', desc: 'Control de acceso basado en roles (RBAC): Administrador, Dirección, Administración, Mantenimiento, Docente, Alumno y Responsable Ambiental con cookies firmadas HttpOnly.' },
      { key: 'arch_ui', cls: 'active', title: 'Frontend', stat: 'XP / 2000', desc: 'HTML5, CSS3 y JavaScript puro modular sin frameworks pesados. Estética retro Windows XP / Portal Web 2000 con secciones separadas y vista de datos al primer vistazo.' },
      { key: 'arch_api', cls: isPg ? 'eco' : '', title: 'API REST', stat: '14 RUTAS', desc: 'Endpoints protegidos bajo /api/* con validación de entrada, generación atómica de folios de fuga y carga consolidada vía /api/snapshot.' },
      { key: 'arch_node', cls: isPg ? 'eco' : '', title: 'Backend', stat: 'EXPRESS', desc: 'Servidor Node.js + Express con cifrado scrypt, firma HMAC-SHA256 de sesiones, cabeceras de seguridad y lista blanca de carpetas públicas.' },
      { key: 'arch_pg', cls: isPg ? 'eco' : '', title: 'PostgreSQL', stat: '10 TABLAS', desc: 'Base de datos relacional con 10 tablas normalizadas, llaves foráneas, 4 vistas analíticas y soporte directo para Render y DBeaver.' },
      { key: 'arch_iot', cls: state.simActive ? 'eco' : '', title: 'Sensores', stat: state.simActive ? 'LIVE' : 'ETAPA 2', desc: 'Preparado para sensores ultrasónicos de nivel y caudalímetros IoT mediante la columna origen (Manual/Sensor) en la tabla lectura.' }
    ];

    document.getElementById('archFlowBox').innerHTML = nodes.map(function (n, idx) {
      SIMCRA.ui.registerDetail(n.key, {
        title: 'Arquitectura · ' + n.title + ' (' + n.stat + ')',
        bodyHtml: SIMCRA.ui.buildDetailBody(
          [
            { k: 'Capa', v: n.title },
            { k: 'Indicador', v: n.stat }
          ],
          n.desc
        )
      });
      return (
        '<button type="button" class="arch-node ' + n.cls + '" data-detail-key="' + n.key + '">' +
        '  <div class="arch-node-title">' + n.title + '</div>' +
        '  <div class="arch-node-stat">' + n.stat + '</div>' +
        '</button>' +
        (idx < nodes.length - 1 ? '<span class="arch-arrow">→</span>' : '')
      );
    }).join('');
  }

  function inspectDeposit(id) {
    const hydro = SIMCRA.metrics.getHydraulicSummary(state.snapshot);
    const dep = hydro.all.find(function (d) { return Number(d.id_cisterna) === Number(id); });
    if (!dep) return;
    const pct = getEffectiveLevel(dep);
    const st = classifyLevel(pct, state.snapshot.settings);
    const lit = Math.round((Number(dep.capacidad) * pct) / 100);

    SIMCRA.ui.openModal({
      title: 'Inspector Hidráulico · ' + dep.nombre,
      bodyHtml: SIMCRA.ui.buildDetailBody(
        [
          { k: 'Tipo / Edificio', v: (dep.tipo || 'Cisterna') + ' · ' + (dep.edificio || 'General') },
          { k: 'Nivel actual', v: pct + '% (' + st.label + ')' },
          { k: 'Volumen disponible', v: SIMCRA.ui.fmtLiters(lit) + ' / ' + SIMCRA.ui.fmtLiters(dep.capacidad) },
          { k: 'Estado operativo', v: dep.estado || 'Activa' },
          { k: 'Última lectura', v: SIMCRA.ui.fmtDateTime(dep.ultimaFecha) },
          { k: 'Registró', v: dep.ultimoUsuario || '—' }
        ],
        'Ubicación: ' + dep.ubicacion
      ),
      footerHtml:
        '<a href="cisternas.html#lectura" class="btn btn-primary">Capturar lectura</a>' +
        '<button type="button" class="btn btn-outline" id="simcraModalOk">Cerrar</button>'
    });
  }

  function inspectBuildingLeaks(edName) {
    const hydro = SIMCRA.metrics.getHydraulicSummary(state.snapshot);
    const ed = hydro.edificios.find(function (e) { return e.nombre === edName; });
    if (!ed) return;
    SIMCRA.ui.openModal({
      title: 'Fugas Activas · ' + ed.nombre,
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
        '<a href="fugas.html#activos" class="btn btn-danger">Atender fugas</a>' +
        '<button type="button" class="btn btn-outline" id="simcraModalOk">Cerrar</button>'
    });
  }

  function toggleSensorSimulation() {
    const btn = document.getElementById('btnToggleSensors');
    state.simActive = !state.simActive;
    if (state.simActive) {
      btn.classList.add('active');
      btn.textContent = 'Detener Sensores';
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
      SIMCRA.ui.toast('Simulación de sensores IoT (Etapa 2) activada.', 'info');
    } else {
      btn.classList.remove('active');
      btn.textContent = 'Simular Sensores';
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
      subtitle: 'Panel principal con secciones separadas: Mapa Hidráulico, Indicadores, Gráficas, Fugas Activas, Metas y Arquitectura.'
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

    state.tabs = SIMCRA.ui.initTabs('dashTabs', {
      defaultTab: 'mapa',
      onChange: function (tabId) {
        if (tabId === 'graficas') renderCharts();
      }
    });

    renderDashboard();
    window.addEventListener('resize', function () {
      if (state.tabs && state.tabs.getActive() === 'graficas') renderCharts();
    });
  });
})();
