/* ==========================================================================
   SIMCRA - Servicio de Indicadores de Éxito y Evaluación de Impacto
   Sección 2.2, RF-17, HU-14, HU-18, HU-19, HU-20 y Sección 17 (Antes/Después)
   ========================================================================== */

(function (global) {
  'use strict';

  const SIMCRA = (global.SIMCRA = global.SIMCRA || {});

  function parseDateMs(str) {
    if (!str) return null;
    const ms = Date.parse(str);
    return isNaN(ms) ? null : ms;
  }

  function avg(arr) {
    if (!arr.length) return 0;
    return arr.reduce(function (s, v) { return s + v; }, 0) / arr.length;
  }

  function extractPeriod(dateStr) {
    return String(dateStr || '').slice(0, 7);
  }

  SIMCRA.metrics = {
    /**
     * Devuelve el nivel más reciente de cada cisterna.
     */
    getLatestCisternLevels: function (cisternas, lecturas, settings) {
      const cfg = settings || SIMCRA.config.DEFAULT_SETTINGS;
      const crit = Number(cfg.alerta_nivel_critico) || 25;
      const prev = Number(cfg.alerta_nivel_preventivo) || 35;

      return (cisternas || []).map(function (c) {
        const list = (lecturas || [])
          .filter(function (l) { return Number(l.id_cisterna) === Number(c.id_cisterna); })
          .sort(function (a, b) { return String(b.fecha).localeCompare(String(a.fecha)); });

        const latest = list[0] || null;
        const nivel = latest ? Number(latest.nivel) : null;
        const litrosDisponibles = nivel !== null ? Math.round((Number(c.capacidad) * nivel) / 100) : 0;

        let statusClass = 'normal';
        let statusLabel = 'Óptimo';
        if (nivel === null) {
          statusLabel = 'Sin lecturas';
        } else if (nivel <= crit) {
          statusClass = 'critical';
          statusLabel = 'Crítico';
        } else if (nivel <= prev) {
          statusClass = 'low';
          statusLabel = 'Preventivo';
        }

        return Object.assign({}, c, {
          nivel: nivel,
          litrosDisponibles: litrosDisponibles,
          ultimaFecha: latest ? latest.fecha : null,
          ultimoUsuario: latest ? latest.usuario : null,
          statusClass: statusClass,
          statusLabel: statusLabel
        });
      });
    },

    /**
     * Calcula los indicadores clave para un periodo específico (YYYY-MM) o global si se omite.
     */
    getPeriodMetrics: function (snapshot, periodo) {
      const settings = snapshot.settings || SIMCRA.config.DEFAULT_SETTINGS;
      const alumnos = Number(settings.poblacion_alumnos) || 1200;

      const consumos = (snapshot.consumos || []).filter(function (c) {
        return !periodo || (c.periodo || extractPeriod(c.fecha)) === periodo;
      });

      const pipas = (snapshot.pipas || []).filter(function (p) {
        return !periodo || extractPeriod(p.fecha) === periodo;
      });

      const fugas = (snapshot.fugas || []).filter(function (f) {
        return !periodo || extractPeriod(f.fecha_reporte) === periodo;
      });

      const totalLitros = consumos.reduce(function (s, c) { return s + (Number(c.litros) || 0); }, 0);
      const consumoPromedioDiario = consumos.length ? Math.round(totalLitros / consumos.length) : 0;
      const litrosPorAlumnoDia = alumnos > 0 ? +(consumoPromedioDiario / alumnos).toFixed(2) : 0;
      const litrosPorAlumnoPeriodo = alumnos > 0 ? +(totalLitros / alumnos).toFixed(1) : 0;

      const numPipas = pipas.length;
      const litrosPipas = pipas.reduce(function (s, p) { return s + (Number(p.litros) || 0); }, 0);
      const gastoPipas = pipas.reduce(function (s, p) { return s + (Number(p.costo) || 0); }, 0);
      const gastoPorAlumno = alumnos > 0 ? +(gastoPipas / alumnos).toFixed(2) : 0;

      const fugasAtendidas = fugas.filter(function (f) { return f.estado === 'Atendida'; });
      const fugasPendientes = fugas.filter(function (f) { return f.estado !== 'Atendida'; });
      const litrosDesperdiciados = fugas.reduce(function (s, f) {
        return s + (Number(f.litros_desperdiciados_est) || 350);
      }, 0);

      const horasAtencion = fugasAtendidas
        .map(function (f) {
          const start = parseDateMs(f.fecha_reporte);
          const end = parseDateMs(f.fecha_atencion);
          if (start === null || end === null || end < start) return null;
          return (end - start) / 3600000;
        })
        .filter(function (v) { return v !== null; });

      const tiempoPromedioAtencionHoras = horasAtencion.length ? +avg(horasAtencion).toFixed(1) : 0;

      return {
        periodo: periodo || 'Todos',
        alumnos: alumnos,
        registrosConsumo: consumos.length,
        totalLitros: totalLitros,
        consumoPromedioDiario: consumoPromedioDiario,
        litrosPorAlumnoDia: litrosPorAlumnoDia,
        litrosPorAlumnoPeriodo: litrosPorAlumnoPeriodo,
        numPipas: numPipas,
        litrosPipas: litrosPipas,
        gastoPipas: gastoPipas,
        gastoPorAlumno: gastoPorAlumno,
        numFugas: fugas.length,
        fugasAtendidas: fugasAtendidas.length,
        fugasPendientes: fugasPendientes.length,
        litrosDesperdiciados: litrosDesperdiciados,
        tiempoPromedioAtencionHoras: tiempoPromedioAtencionHoras
      };
    },

    /**
     * Resumen hidráulico del plantel: 2 cisternas (50k y 35k) + 8 tinacos (2 por edificio) + fugas por edificio.
     */
    getHydraulicSummary: function (snapshot) {
      const all = this.getLatestCisternLevels(snapshot.cisternas, snapshot.lecturas, snapshot.settings);
      const cisternas = all.filter(function (d) { return (d.tipo || 'Cisterna') === 'Cisterna'; });
      const tinacos = all.filter(function (d) { return d.tipo === 'Tinaco'; });

      const capCisternas = cisternas.reduce(function (s, c) { return s + (Number(c.capacidad) || 0); }, 0);
      const dispCisternas = cisternas.reduce(function (s, c) { return s + (Number(c.litrosDisponibles) || 0); }, 0);
      const capTinacos = tinacos.reduce(function (s, t) { return s + (Number(t.capacidad) || 0); }, 0);
      const dispTinacos = tinacos.reduce(function (s, t) { return s + (Number(t.litrosDisponibles) || 0); }, 0);

      const edificiosNames = ((SIMCRA.config && SIMCRA.config.EDIFICIOS) || ['Edificio A', 'Edificio B', 'Edificio C', 'Edificio D']).slice();
      // Incluir cualquier otro edificio/zona donde se hayan dado de alta tinacos (ej. General)
      tinacos.forEach(function (t) {
        const ed = t.edificio || 'General';
        if (edificiosNames.indexOf(ed) === -1) edificiosNames.push(ed);
      });
      const fugasActivas = (snapshot.fugas || []).filter(function (f) { return f.estado !== 'Atendida'; });

      const edificios = edificiosNames.map(function (edName, idx) {
        const tList = tinacos.filter(function (t) { return (t.edificio || 'General') === edName; });
        const fList = fugasActivas.filter(function (f) {
          return f.edificio === edName || String(f.ubicacion || '').indexOf(edName) !== -1;
        });
        const cap = tList.reduce(function (s, t) { return s + (Number(t.capacidad) || 0); }, 0);
        const disp = tList.reduce(function (s, t) { return s + (Number(t.litrosDisponibles) || 0); }, 0);
        return {
          nombre: edName,
          cisternaOrigen: idx < 2 ? 'Cisterna Principal (50k)' : (idx < 4 ? 'Cisterna Secundaria (35k)' : 'Red General del Plantel'),
          tinacos: tList,
          fugasActivas: fList,
          capacidad: cap,
          disponible: disp,
          porcentaje: cap > 0 ? Math.round((disp / cap) * 100) : 0
        };
      });

      const capTotal = capCisternas + capTinacos;
      const dispTotal = dispCisternas + dispTinacos;

      return {
        all: all,
        cisternas: cisternas,
        tinacos: tinacos,
        edificios: edificios,
        capCisternas: capCisternas,
        dispCisternas: dispCisternas,
        capTinacos: capTinacos,
        dispTinacos: dispTinacos,
        capTotal: capTotal,
        dispTotal: dispTotal,
        pctTotal: capTotal > 0 ? Math.round((dispTotal / capTotal) * 100) : 0,
        fugasGenerales: fugasActivas.filter(function (f) { return !f.edificio || f.edificio === 'General'; })
      };
    },

    /**
     * Evaluación de Impacto Antes vs Después (Sección 17) e Indicadores Ambientales (HU-19).
     */
    getImpactComparison: function (snapshot) {
      const settings = snapshot.settings || SIMCRA.config.DEFAULT_SETTINGS;
      const periodoBase = settings.periodo_linea_base || '2026-10';
      const periodoActual = settings.periodo_actual || '2026-11';

      const antes = this.getPeriodMetrics(snapshot, periodoBase);
      const despues = this.getPeriodMetrics(snapshot, periodoActual);

      const ahorroDiarioLitros = Math.max(0, antes.consumoPromedioDiario - despues.consumoPromedioDiario);
      const reduccionPct = antes.consumoPromedioDiario > 0
        ? +(((antes.consumoPromedioDiario - despues.consumoPromedioDiario) / antes.consumoPromedioDiario) * 100).toFixed(1)
        : 0;

      const ahorroPipas = antes.numPipas - despues.numPipas;
      const ahorroPesos = antes.gastoPipas - despues.gastoPipas;
      const mejoraTiempoHoras = +(antes.tiempoPromedioAtencionHoras - despues.tiempoPromedioAtencionHoras).toFixed(1);

      // Proyección escolar (200 días efectivos de clase al año)
      const ahorroMensualEstimadoLitros = ahorroDiarioLitros * 20;
      const ahorroAnualEstimadoLitros = ahorroDiarioLitros * 200;
      const pipasAnualesEvitadas = +(ahorroAnualEstimadoLitros / 10000).toFixed(1);
      // Factor estimado de bombeo/transporte urbano: ~0.42 kg CO2 por cada 1,000 L suministrados por pipa
      const co2EvitadoKg = +((ahorroAnualEstimadoLitros / 1000) * 0.42).toFixed(1);

      return {
        antes: antes,
        despues: despues,
        ahorroDiarioLitros: ahorroDiarioLitros,
        reduccionPct: reduccionPct,
        ahorroPipas: ahorroPipas,
        ahorroPesos: ahorroPesos,
        mejoraTiempoHoras: mejoraTiempoHoras,
        ahorroMensualEstimadoLitros: ahorroMensualEstimadoLitros,
        ahorroAnualEstimadoLitros: ahorroAnualEstimadoLitros,
        pipasAnualesEvitadas: pipasAnualesEvitadas,
        co2EvitadoKg: co2EvitadoKg
      };
    },

    /**
     * Lista todos los periodos (YYYY-MM) existentes en consumos o pipas ordenados.
     */
    getAvailablePeriods: function (snapshot) {
      const set = {};
      (snapshot.consumos || []).forEach(function (c) {
        const p = c.periodo || extractPeriod(c.fecha);
        if (p) set[p] = true;
      });
      (snapshot.pipas || []).forEach(function (p) {
        const per = extractPeriod(p.fecha);
        if (per) set[per] = true;
      });
      return Object.keys(set).sort();
    },

    /**
     * Agrupa fugas por ubicación para identificar zonas problemáticas (HU-18).
     */
    getLeaksByZone: function (fugas) {
      const map = {};
      (fugas || []).forEach(function (f) {
        const key = f.ubicacion || 'Sin ubicación';
        map[key] = (map[key] || 0) + 1;
      });
      return Object.keys(map)
        .map(function (ubicacion) {
          return { ubicacion: ubicacion, total: map[ubicacion] };
        })
        .sort(function (a, b) { return b.total - a.total; });
    },

    /**
     * Calcula el avance respecto a una meta configurada (RF-18, HU-20).
     */
    getGoalStatus: function (meta, snapshot) {
      const metrics = this.getPeriodMetrics(snapshot, meta.periodo);
      const actual = metrics.consumoPromedioDiario;
      const objetivo = Number(meta.consumo_objetivo) || 0;
      const cumplido = actual > 0 && actual <= objetivo;
      const diferencia = actual - objetivo;
      const ratio = objetivo > 0 && actual > 0 ? Math.min(130, Math.round((actual / objetivo) * 100)) : 0;

      return {
        actualDiario: actual,
        objetivoDiario: objetivo,
        cumplido: cumplido,
        diferenciaLitros: diferencia,
        porcentajeUsoObjetivo: ratio
      };
    }
  };
})(window);
