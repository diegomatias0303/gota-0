/* ==========================================================================
   SIMCRA - Motor de Alertas Automáticas (RF-12, RF-13, HU-09, HU-10)
   Detecta bajo nivel de cisternas, consumo anormalmente alto y fugas críticas
   ========================================================================== */

(function (global) {
  'use strict';

  const SIMCRA = (global.SIMCRA = global.SIMCRA || {});

  SIMCRA.alerts = {
    evaluate: function (snapshot) {
      const alerts = [];
      const settings = snapshot.settings || SIMCRA.config.DEFAULT_SETTINGS;
      const critico = Number(settings.alerta_nivel_critico) || 25;
      const preventivo = Number(settings.alerta_nivel_preventivo) || 35;
      const consumoEsperado = Number(settings.consumo_diario_esperado) || 15500;
      const umbralPct = Number(settings.alerta_consumo_porcentaje) || 25;
      const umbralLitros = Math.round(consumoEsperado * (1 + umbralPct / 100));

      // 1. Alertas RF-12: Nivel bajo en cisternas activas
      const cisternStates = SIMCRA.metrics.getLatestCisternLevels(snapshot.cisternas, snapshot.lecturas);
      cisternStates.forEach(function (c) {
        if (c.estado !== 'Activa' || c.nivel === null) return;
        if (c.nivel <= critico) {
          alerts.push({
            id: 'cisterna-crit-' + c.id_cisterna,
            tipo: 'RF-12 · Nivel Crítico',
            severity: 'danger',
            titulo: 'Nivel crítico en ' + c.nombre + ' (' + c.nivel + '%)',
            descripcion: 'Quedan aproximadamente ' + SIMCRA.ui.fmtLiters(c.litrosDisponibles) + ' de ' + SIMCRA.ui.fmtLiters(c.capacidad) + '. Se recomienda solicitar pipa de inmediato.',
            link: 'cisternas.html'
          });
        } else if (c.nivel <= preventivo) {
          alerts.push({
            id: 'cisterna-prev-' + c.id_cisterna,
            tipo: 'RF-12 · Nivel Preventivo',
            severity: 'warning',
            titulo: 'Nivel bajo preventivo en ' + c.nombre + ' (' + c.nivel + '%)',
            descripcion: 'Disponibilidad actual: ' + SIMCRA.ui.fmtLiters(c.litrosDisponibles) + '. Programar monitoreo y posible abastecimiento.',
            link: 'cisternas.html'
          });
        }
      });

      // 2. Alertas RF-13: Consumos superiores al comportamiento esperado (últimos 14 registros)
      const consumosOrdenados = (snapshot.consumos || [])
        .slice()
        .sort(function (a, b) { return String(b.fecha).localeCompare(String(a.fecha)); })
        .slice(0, 10);

      consumosOrdenados.forEach(function (item) {
        const litros = Number(item.litros) || 0;
        if (litros > umbralLitros) {
          const excesoPct = Math.round(((litros - consumoEsperado) / consumoEsperado) * 100);
          alerts.push({
            id: 'consumo-alto-' + item.id_consumo,
            tipo: 'RF-13 · Consumo Anormal',
            severity: 'danger',
            titulo: 'Consumo anormalmente alto el ' + SIMCRA.ui.fmtDate(item.fecha),
            descripcion: 'Se registraron ' + SIMCRA.ui.fmtLiters(litros) + ' (+' + excesoPct + '% sobre el esperado de ' + SIMCRA.ui.fmtLiters(consumoEsperado) + '). Revisar posibles fugas.',
            link: 'consumo.html'
          });
        }
      });

      // 3. Alertas de fugas de prioridad Alta sin atender
      const fugasCriticas = (snapshot.fugas || []).filter(function (f) {
        return f.prioridad === 'Alta' && f.estado !== 'Atendida';
      });

      fugasCriticas.forEach(function (f) {
        alerts.push({
          id: 'fuga-alta-' + f.id_fuga,
          tipo: 'Fuga Prioridad Alta',
          severity: 'warning',
          titulo: f.folio + ' · ' + f.ubicacion + ' (' + f.estado + ')',
          descripcion: f.descripcion,
          link: 'fugas.html'
        });
      });

      return alerts;
    }
  };
})(window);
