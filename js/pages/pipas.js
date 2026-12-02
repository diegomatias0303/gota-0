/* ==========================================================================
   Gota-0 - Controlador de Pipas y Gastos (Secciones Separadas + Dato Primero)
   ========================================================================== */

(function () {
  'use strict';

  let snapshot = null;
  let currentUser = null;
  let tabs = null;

  function renderChart() {
    if (!snapshot) return;
    const byMonth = {};
    (snapshot.pipas || []).forEach(function (p) {
      const m = String(p.fecha).slice(0, 7);
      byMonth[m] = (byMonth[m] || 0) + (Number(p.costo) || 0);
    });
    const months = Object.keys(byMonth).sort();

    SIMCRA.charts.drawBarChart(document.getElementById('chartGastoPipas'), {
      labels: months.map(function (m) { return SIMCRA.ui.fmtPeriod(m); }),
      datasets: [
        {
          label: 'Gasto mensual',
          color: '#d98200',
          values: months.map(function (m) { return byMonth[m]; })
        }
      ],
      unit: '$'
    });
  }

  function openPipaDetail(p, cisName) {
    const canManage = SIMCRA.auth.can('managePipas');
    const unitCost = Number(p.litros) > 0 ? '$' + (Number(p.costo) / Number(p.litros)).toFixed(3) : '$0.000';
    const delBtn = canManage
      ? '<button type="button" class="btn btn-danger" id="modalDelPipa">Eliminar registro</button>'
      : '';

    SIMCRA.ui.openModal({
      title: 'Abastecimiento Pipa #' + p.id_pipa + ' · ' + SIMCRA.ui.fmtDate(p.fecha),
      bodyHtml: SIMCRA.ui.buildDetailBody(
        [
          { k: 'Fecha', v: SIMCRA.ui.fmtDate(p.fecha) },
          { k: 'Cisterna abastecida', v: cisName },
          { k: 'Proveedor', v: p.proveedor },
          { k: 'Litros', v: SIMCRA.ui.fmtLiters(p.litros) },
          { k: 'Costo total', v: SIMCRA.ui.fmtCurrency(p.costo) },
          { k: 'Costo unitario', v: unitCost + ' / L' },
          { k: 'Responsable', v: p.responsable }
        ],
        p.observaciones || 'Sin observaciones adicionales.'
      ),
      footerHtml: delBtn + '<button type="button" class="btn btn-outline" id="simcraModalOk">Cerrar</button>'
    });

    const btn = document.getElementById('modalDelPipa');
    if (btn) {
      btn.addEventListener('click', async function () {
        if (!confirm('¿Eliminar este registro de pipa?')) return;
        try {
          await SIMCRA.repo.remove('pipas', p.id_pipa, {
            modulo: 'Pipas',
            detalle: 'Se eliminó el registro de pipa #' + p.id_pipa + '.'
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

  function render() {
    const filterMes = document.getElementById('filterPipaMes').value;
    const alumnos = Number(snapshot.settings.poblacion_alumnos) || 1200;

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

    // Fichas de indicadores (SOLO DATO / $)
    document.getElementById('pipasKpiGrid').innerHTML = [
      SIMCRA.ui.renderDataTile({
        key: 'pipas_kpi_costo',
        tone: 'warning',
        label: 'Gasto Total',
        value: SIMCRA.ui.fmtCurrency(totalCosto),
        modalTitle: 'Gasto Acumulado en Pipas',
        kv: [
          { k: 'Monto total', v: SIMCRA.ui.fmtCurrency(totalCosto) },
          { k: 'Periodo filtrado', v: filterMes ? SIMCRA.ui.fmtPeriod(filterMes) : 'Histórico completo' },
          { k: 'Costo promedio/pipa', v: SIMCRA.ui.fmtCurrency(costoProm) }
        ],
        description: 'Total ejercido en contratación de pipas externas de agua potable.'
      }),
      SIMCRA.ui.renderDataTile({
        key: 'pipas_kpi_num',
        label: 'Pipas Recibidas',
        value: String(totalPipas),
        modalTitle: 'Número de Pipas Recibidas',
        kv: [
          { k: 'Total entregas', v: String(totalPipas) },
          { k: 'Promedio por pipa', v: SIMCRA.ui.fmtCurrency(costoProm) }
        ],
        description: 'Cantidad de suministros registrados en el periodo seleccionado.'
      }),
      SIMCRA.ui.renderDataTile({
        key: 'pipas_kpi_litros',
        tone: 'navy',
        label: 'Agua Comprada',
        value: SIMCRA.ui.fmtLiters(totalLitros),
        modalTitle: 'Volumen Abastecido por Pipas',
        kv: [
          { k: 'Litros totales', v: SIMCRA.ui.fmtLiters(totalLitros) },
          { k: 'Costo por litro', v: totalLitros > 0 ? '$' + (totalCosto / totalLitros).toFixed(3) : '$0.000' }
        ],
        description: 'Volumen externo inyectado a las cisternas principales del CBTis 166.'
      }),
      SIMCRA.ui.renderDataTile({
        key: 'pipas_kpi_alumno',
        tone: 'eco',
        label: 'Gasto / Alumno',
        value: SIMCRA.ui.fmtCurrency(alumnos > 0 ? totalCosto / alumnos : 0),
        modalTitle: 'Gasto en Pipas por Alumno',
        kv: [
          { k: 'Costo per cápita', v: SIMCRA.ui.fmtCurrency(alumnos > 0 ? totalCosto / alumnos : 0) },
          { k: 'Población escolar', v: SIMCRA.ui.fmtNumber(alumnos) + ' alumnos' }
        ],
        description: 'Proporción del gasto de abastecimiento externo distribuido entre la matrícula estudiantil.'
      })
    ].join('');

    if (!tabs || tabs.getActive() === 'grafica') renderChart();

    const tbody = document.getElementById('pipasTableBody');
    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="empty-state">No hay pipas registradas.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(function (p) {
      return (
        '<tr class="clickable-row" data-open-pipa="' + p.id_pipa + '">' +
        '  <td class="font-mono">' + SIMCRA.ui.fmtDate(p.fecha) + '</td>' +
        '  <td class="fw-700">' + SIMCRA.ui.esc(p.proveedor) + '</td>' +
        '  <td class="text-right font-mono">' + SIMCRA.ui.fmtLiters(p.litros) + '</td>' +
        '  <td class="text-right font-mono fw-700">' + SIMCRA.ui.fmtCurrency(p.costo) + '</td>' +
        '  <td class="no-print"><button type="button" class="btn btn-outline btn-sm" data-open-pipa="' + p.id_pipa + '">Abrir</button></td>' +
        '</tr>'
      );
    }).join('');
  }

  async function refresh(preloadedSnapshot) {
    snapshot = preloadedSnapshot || (await SIMCRA.repo.getAllSnapshot());
    document.getElementById('tabBadgePipas').textContent = String((snapshot.pipas || []).length);

    const soloCisternas = (snapshot.cisternas || []).filter(function (c) { return (c.tipo || 'Cisterna') === 'Cisterna'; });
    document.getElementById('pipaCisterna').innerHTML = (soloCisternas.length ? soloCisternas : (snapshot.cisternas || [])).map(function (c) {
      return '<option value="' + c.id_cisterna + '">' + SIMCRA.ui.esc(c.nombre) + '</option>';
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
      subtitle: 'Secciones separadas para indicadores económicos, gráfica mensual, captura de pipas e historial.'
    });
    if (!ctx) return;

    currentUser = ctx.user;
    snapshot = ctx.snapshot;

    if (!SIMCRA.auth.can('managePipas')) {
      document.getElementById('tabBtnRegistrarPipa').classList.add('hidden');
    }

    tabs = SIMCRA.ui.initTabs('pipasTabs', {
      defaultTab: 'resumen',
      onChange: function (tabId) {
        if (tabId === 'grafica') renderChart();
      }
    });

    document.getElementById('pipaFecha').value = SIMCRA.ui.todayISO();
    document.getElementById('pipaResponsable').value = currentUser.nombre;
    document.getElementById('filterPipaMes').addEventListener('change', render);

    document.getElementById('pipasTableBody').addEventListener('click', function (ev) {
      const el = ev.target.closest('[data-open-pipa]');
      if (!el) return;
      const id = Number(el.getAttribute('data-open-pipa'));
      const p = (snapshot.pipas || []).find(function (x) { return Number(x.id_pipa) === id; });
      if (!p) return;
      const cis = (snapshot.cisternas || []).find(function (x) { return Number(x.id_cisterna) === Number(p.id_cisterna); });
      openPipaDetail(p, cis ? cis.nombre : 'General');
    });

    document.getElementById('pipaForm').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      try {
        const record = {
          fecha: document.getElementById('pipaFecha').value,
          id_cisterna: Number(document.getElementById('pipaCisterna').value) || null,
          litros: Math.round(Number(document.getElementById('pipaLitros').value)),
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
        SIMCRA.ui.toast('Abastecimiento de pipa registrado.', 'success');
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
      }
    });

    document.getElementById('btnExportPipasCsv').addEventListener('click', function () {
      const headers = ['ID', 'Fecha', 'Proveedor', 'Litros', 'Costo MXN', 'Responsable', 'Observaciones'];
      const rows = (snapshot.pipas || []).map(function (p) {
        return [p.id_pipa, p.fecha, p.proveedor, p.litros, p.costo, p.responsable, p.observaciones];
      });
      SIMCRA.ui.exportCSV('Gota-0_Pipas_Gastos.csv', headers, rows);
      SIMCRA.ui.toast('Archivo CSV descargado.', 'success');
    });

    await refresh(ctx.snapshot);
    window.addEventListener('resize', function () {
      if (tabs && tabs.getActive() === 'grafica') renderChart();
    });
  });
})();
