/* ==========================================================================
   SIMCRA - Motor de Gráficas en Canvas 2D sin dependencias externas (RF-14)
   Soporta HiDPI/Retina, líneas de tendencia con umbral y barras comparativas
   ========================================================================== */

(function (global) {
  'use strict';

  const SIMCRA = (global.SIMCRA = global.SIMCRA || {});

  function prepareCanvas(canvas) {
    const parent = canvas.parentElement;
    const width = Math.max(280, (parent && parent.clientWidth) || 500);
    const height = Math.max(200, (parent && parent.clientHeight) || 260);
    const dpr = Math.min(global.devicePixelRatio || 1, 2);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    return { ctx: ctx, width: width, height: height };
  }

  function formatAxisValue(val, unit) {
    if (unit === '$') {
      return '$' + (val >= 1000 ? (val / 1000).toFixed(1) + 'k' : Math.round(val));
    }
    if (val >= 1000) {
      return (val / 1000).toFixed(1) + 'k';
    }
    return String(Math.round(val));
  }

  SIMCRA.charts = {
    /**
     * Gráfica de línea + área con línea opcional de umbral de alerta (RF-13).
     */
    drawLineChart: function (canvas, opts) {
      if (!canvas) return;
      const setup = prepareCanvas(canvas);
      const ctx = setup.ctx;
      const w = setup.width;
      const h = setup.height;

      const labels = opts.labels || [];
      const values = opts.values || [];
      const color = opts.color || '#0284c7';
      const unit = opts.unit || 'L';

      if (!values.length) {
        ctx.fillStyle = '#64748b';
        ctx.font = '13px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Sin datos disponibles para graficar.', w / 2, h / 2);
        return;
      }

      const pad = { top: 24, right: 20, bottom: 38, left: 56 };
      const plotW = w - pad.left - pad.right;
      const plotH = h - pad.top - pad.bottom;

      let maxVal = Math.max.apply(null, values);
      if (opts.threshold && opts.threshold > maxVal) maxVal = opts.threshold;
      maxVal = Math.ceil((maxVal * 1.15) / 1000) * 1000 || 100;

      // Rejilla horizontal y etiquetas Y
      const steps = 4;
      ctx.font = '11px Segoe UI, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';

      for (let i = 0; i <= steps; i++) {
        const val = (maxVal / steps) * i;
        const y = pad.top + plotH - (val / maxVal) * plotH;
        ctx.strokeStyle = '#e2edf5';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(w - pad.right, y);
        ctx.stroke();

        ctx.fillStyle = '#64748b';
        ctx.fillText(formatAxisValue(val, unit), pad.left - 8, y);
      }

      // Línea de umbral (ej. consumo anormal)
      if (opts.threshold) {
        const ty = pad.top + plotH - (opts.threshold / maxVal) * plotH;
        ctx.save();
        ctx.strokeStyle = '#dc2626';
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(pad.left, ty);
        ctx.lineTo(w - pad.right, ty);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#dc2626';
        ctx.textAlign = 'left';
        ctx.font = '600 10.5px Segoe UI, sans-serif';
        ctx.fillText(opts.thresholdLabel || 'Umbral', pad.left + 6, ty - 8);
      }

      // Coordenadas de puntos
      const stepX = values.length > 1 ? plotW / (values.length - 1) : 0;
      const pts = values.map(function (v, idx) {
        const x = values.length > 1 ? pad.left + idx * stepX : pad.left + plotW / 2;
        const y = pad.top + plotH - (v / maxVal) * plotH;
        return { x: x, y: y, v: v, label: labels[idx] || '' };
      });

      // Área sombreada
      const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
      grad.addColorStop(0, 'rgba(2, 132, 199, 0.24)');
      grad.addColorStop(1, 'rgba(2, 132, 199, 0.01)');

      ctx.beginPath();
      ctx.moveTo(pts[0].x, pad.top + plotH);
      pts.forEach(function (p) { ctx.lineTo(p.x, p.y); });
      ctx.lineTo(pts[pts.length - 1].x, pad.top + plotH);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Trazo principal
      ctx.beginPath();
      pts.forEach(function (p, i) {
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.6;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Puntos y etiquetas X
      const labelStep = Math.max(1, Math.ceil(pts.length / 8));
      pts.forEach(function (p, idx) {
        const isAlert = opts.threshold && p.v > opts.threshold;
        ctx.beginPath();
        ctx.arc(p.x, p.y, isAlert ? 5.2 : 4, 0, Math.PI * 2);
        ctx.fillStyle = isAlert ? '#dc2626' : '#ffffff';
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = isAlert ? '#991b1b' : color;
        ctx.stroke();

        if (idx % labelStep === 0 || idx === pts.length - 1) {
          ctx.fillStyle = '#475569';
          ctx.font = '11px Segoe UI, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText(p.label, p.x, pad.top + plotH + 10);
        }
      });
    },

    /**
     * Gráfica de barras (simples o agrupadas para comparar periodos HU-12).
     */
    drawBarChart: function (canvas, opts) {
      if (!canvas) return;
      const setup = prepareCanvas(canvas);
      const ctx = setup.ctx;
      const w = setup.width;
      const h = setup.height;

      const labels = opts.labels || [];
      const datasets = opts.datasets || [];
      const unit = opts.unit || 'L';

      if (!labels.length || !datasets.length) {
        ctx.fillStyle = '#64748b';
        ctx.font = '13px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Sin datos disponibles para graficar.', w / 2, h / 2);
        return;
      }

      const pad = { top: 24, right: 18, bottom: 38, left: 56 };
      const plotW = w - pad.left - pad.right;
      const plotH = h - pad.top - pad.bottom;

      let maxVal = 0;
      datasets.forEach(function (ds) {
        (ds.values || []).forEach(function (v) {
          if (v > maxVal) maxVal = v;
        });
      });
      maxVal = Math.ceil((maxVal * 1.18) / 100) * 100 || 100;

      // Rejilla Y
      const steps = 4;
      ctx.font = '11px Segoe UI, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let i = 0; i <= steps; i++) {
        const val = (maxVal / steps) * i;
        const y = pad.top + plotH - (val / maxVal) * plotH;
        ctx.strokeStyle = '#e2edf5';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(w - pad.right, y);
        ctx.stroke();

        ctx.fillStyle = '#64748b';
        ctx.fillText(formatAxisValue(val, unit), pad.left - 8, y);
      }

      const groupW = plotW / labels.length;
      const barGap = 5;
      const maxGroupInner = Math.min(groupW * 0.72, 110);
      const barW = Math.max(12, (maxGroupInner - barGap * (datasets.length - 1)) / datasets.length);

      labels.forEach(function (lbl, gIdx) {
        const totalBarsW = datasets.length * barW + (datasets.length - 1) * barGap;
        const startX = pad.left + gIdx * groupW + (groupW - totalBarsW) / 2;

        datasets.forEach(function (ds, dIdx) {
          const val = Number((ds.values || [])[gIdx]) || 0;
          const barH = (val / maxVal) * plotH;
          const x = startX + dIdx * (barW + barGap);
          const y = pad.top + plotH - barH;

          ctx.fillStyle = ds.color || '#0284c7';
          ctx.beginPath();
          const r = Math.min(5, barW / 3, barH);
          ctx.moveTo(x, y + r);
          ctx.arcTo(x, y, x + r, y, r);
          ctx.arcTo(x + barW, y, x + barW, y + r, r);
          ctx.lineTo(x + barW, pad.top + plotH);
          ctx.lineTo(x, pad.top + plotH);
          ctx.closePath();
          ctx.fill();

          if (val > 0 && barW >= 18) {
            ctx.fillStyle = '#1e293b';
            ctx.font = '600 10.5px Segoe UI, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.fillText(formatAxisValue(val, unit), x + barW / 2, y - 4);
          }
        });

        ctx.fillStyle = '#475569';
        ctx.font = '11px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(lbl, pad.left + gIdx * groupW + groupW / 2, pad.top + plotH + 10);
      });
    },

    /**
     * Gráfica de Dona/Anillo (ej. Distribución de Consumo vs Litros Desperdiciados vs Ahorro).
     */
    drawDonutChart: function (canvas, opts) {
      if (!canvas) return;
      const setup = prepareCanvas(canvas);
      const ctx = setup.ctx;
      const w = setup.width;
      const h = setup.height;

      const segments = (opts.segments || []).filter(function (s) { return Number(s.value) > 0; });
      const total = segments.reduce(function (sum, s) { return sum + Number(s.value); }, 0);

      if (!total) {
        ctx.fillStyle = '#64748b';
        ctx.font = '13px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Sin datos disponibles.', w / 2, h / 2);
        return;
      }

      const cx = w / 2;
      const cy = h / 2;
      const outerR = Math.min(w, h) * 0.42;
      const innerR = outerR * 0.62;
      let startAngle = -Math.PI / 2;

      segments.forEach(function (seg) {
        const slice = (Number(seg.value) / total) * Math.PI * 2;
        const endAngle = startAngle + slice;

        ctx.beginPath();
        ctx.arc(cx, cy, outerR, startAngle, endAngle);
        ctx.arc(cx, cy, innerR, endAngle, startAngle, true);
        ctx.closePath();
        ctx.fillStyle = seg.color || '#0284c7';
        ctx.fill();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();

        startAngle = endAngle;
      });

      // Texto central
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 18px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(opts.centerValue || '', cx, cy - 8);

      ctx.fillStyle = '#64748b';
      ctx.font = '600 11px Segoe UI, sans-serif';
      ctx.fillText(opts.centerLabel || '', cx, cy + 12);
    }
  };
})(window);
