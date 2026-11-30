/* ==========================================================================
   Gota-0 - Motor de Gráficas en Canvas 2D estilo Windows XP / Office 2003
   Soporta HiDPI/Retina, líneas de tendencia con umbral y barras con brillo
   ========================================================================== */

(function (global) {
  'use strict';

  const SIMCRA = (global.SIMCRA = global.SIMCRA || {});

  function prepareCanvas(canvas) {
    const parent = canvas.parentElement;
    const width = Math.max(260, ((parent && parent.clientWidth) || 500) - 8);
    const height = Math.max(190, ((parent && parent.clientHeight) || 255) - 8);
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
      const color = opts.color || '#1f75e8';
      const unit = opts.unit || 'L';

      if (!values.length) {
        ctx.fillStyle = '#5c687e';
        ctx.font = '12px Tahoma, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Sin datos disponibles para graficar.', w / 2, h / 2);
        return;
      }

      const pad = { top: 22, right: 18, bottom: 34, left: 52 };
      const plotW = w - pad.left - pad.right;
      const plotH = h - pad.top - pad.bottom;

      let maxVal = Math.max.apply(null, values);
      if (opts.threshold && opts.threshold > maxVal) maxVal = opts.threshold;
      maxVal = Math.ceil((maxVal * 1.15) / 1000) * 1000 || 100;

      // Fondo sutil de área de trazado
      ctx.fillStyle = '#fafcff';
      ctx.fillRect(pad.left, pad.top, plotW, plotH);
      ctx.strokeStyle = '#c5d7ef';
      ctx.lineWidth = 1;
      ctx.strokeRect(pad.left, pad.top, plotW, plotH);

      // Rejilla horizontal y etiquetas Y
      const steps = 4;
      ctx.font = '10.5px Tahoma, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';

      for (let i = 0; i <= steps; i++) {
        const val = (maxVal / steps) * i;
        const y = pad.top + plotH - (val / maxVal) * plotH;
        ctx.strokeStyle = '#d9e5f5';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(w - pad.right, y);
        ctx.stroke();

        ctx.fillStyle = '#4a5974';
        ctx.fillText(formatAxisValue(val, unit), pad.left - 7, y);
      }

      // Línea de umbral (ej. consumo anormal)
      if (opts.threshold) {
        const ty = pad.top + plotH - (opts.threshold / maxVal) * plotH;
        ctx.save();
        ctx.strokeStyle = '#d9361e';
        ctx.setLineDash([5, 3]);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(pad.left, ty);
        ctx.lineTo(w - pad.right, ty);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#b8240e';
        ctx.textAlign = 'left';
        ctx.font = '700 10px Tahoma, sans-serif';
        ctx.fillText(opts.thresholdLabel || 'Umbral', pad.left + 6, ty - 7);
      }

      // Coordenadas de puntos
      const stepX = values.length > 1 ? plotW / (values.length - 1) : 0;
      const pts = values.map(function (v, idx) {
        const x = values.length > 1 ? pad.left + idx * stepX : pad.left + plotW / 2;
        const y = pad.top + plotH - (v / maxVal) * plotH;
        return { x: x, y: y, v: v, label: labels[idx] || '' };
      });

      // Área sombreada celeste XP
      const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
      grad.addColorStop(0, 'rgba(31, 117, 232, 0.28)');
      grad.addColorStop(1, 'rgba(31, 117, 232, 0.03)');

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
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Puntos y etiquetas X
      const labelStep = Math.max(1, Math.ceil(pts.length / 8));
      pts.forEach(function (p, idx) {
        const isAlert = opts.threshold && p.v > opts.threshold;
        ctx.beginPath();
        ctx.arc(p.x, p.y, isAlert ? 4.8 : 3.8, 0, Math.PI * 2);
        ctx.fillStyle = isAlert ? '#d9361e' : '#ffffff';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = isAlert ? '#8c1908' : color;
        ctx.stroke();

        if (idx % labelStep === 0 || idx === pts.length - 1) {
          ctx.fillStyle = '#3f4b61';
          ctx.font = '10.5px Tahoma, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText(p.label, p.x, pad.top + plotH + 8);
        }
      });
    },

    /**
     * Gráfica de barras con brillo clásico Windows XP / Excel 2003.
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
        ctx.fillStyle = '#5c687e';
        ctx.font = '12px Tahoma, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Sin datos disponibles para graficar.', w / 2, h / 2);
        return;
      }

      const pad = { top: 22, right: 16, bottom: 34, left: 52 };
      const plotW = w - pad.left - pad.right;
      const plotH = h - pad.top - pad.bottom;

      let maxVal = 0;
      datasets.forEach(function (ds) {
        (ds.values || []).forEach(function (v) {
          if (v > maxVal) maxVal = v;
        });
      });
      maxVal = Math.ceil((maxVal * 1.18) / 100) * 100 || 100;

      // Fondo de área
      ctx.fillStyle = '#fafcff';
      ctx.fillRect(pad.left, pad.top, plotW, plotH);
      ctx.strokeStyle = '#c5d7ef';
      ctx.lineWidth = 1;
      ctx.strokeRect(pad.left, pad.top, plotW, plotH);

      // Rejilla Y
      const steps = 4;
      ctx.font = '10.5px Tahoma, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let i = 0; i <= steps; i++) {
        const val = (maxVal / steps) * i;
        const y = pad.top + plotH - (val / maxVal) * plotH;
        ctx.strokeStyle = '#d9e5f5';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(w - pad.right, y);
        ctx.stroke();

        ctx.fillStyle = '#4a5974';
        ctx.fillText(formatAxisValue(val, unit), pad.left - 7, y);
      }

      const groupW = plotW / labels.length;
      const barGap = 5;
      const maxGroupInner = Math.min(groupW * 0.72, 106);
      const barW = Math.max(12, (maxGroupInner - barGap * (datasets.length - 1)) / datasets.length);

      labels.forEach(function (lbl, gIdx) {
        const totalBarsW = datasets.length * barW + (datasets.length - 1) * barGap;
        const startX = pad.left + gIdx * groupW + (groupW - totalBarsW) / 2;

        datasets.forEach(function (ds, dIdx) {
          const val = Number((ds.values || [])[gIdx]) || 0;
          const barH = (val / maxVal) * plotH;
          const x = startX + dIdx * (barW + barGap);
          const y = pad.top + plotH - barH;
          const baseColor = ds.color || '#1f75e8';

          // Barra con borde nítido y brillo lateral XP
          ctx.fillStyle = baseColor;
          ctx.beginPath();
          const r = Math.min(3, barW / 4, barH);
          ctx.moveTo(x, y + r);
          ctx.arcTo(x, y, x + r, y, r);
          ctx.arcTo(x + barW, y, x + barW, y + r, r);
          ctx.lineTo(x + barW, pad.top + plotH);
          ctx.lineTo(x, pad.top + plotH);
          ctx.closePath();
          ctx.fill();

          // Brillo vítreo izquierdo
          const sheen = ctx.createLinearGradient(x, y, x + barW, y);
          sheen.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
          sheen.addColorStop(0.42, 'rgba(255, 255, 255, 0.08)');
          sheen.addColorStop(1, 'rgba(0, 18, 60, 0.14)');
          ctx.fillStyle = sheen;
          ctx.fill();

          ctx.strokeStyle = 'rgba(0, 24, 72, 0.28)';
          ctx.lineWidth = 1;
          ctx.stroke();

          if (val > 0 && barW >= 18) {
            ctx.fillStyle = '#002875';
            ctx.font = '700 10px Tahoma, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.fillText(formatAxisValue(val, unit), x + barW / 2, y - 3);
          }
        });

        ctx.fillStyle = '#3f4b61';
        ctx.font = '10.5px Tahoma, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(lbl, pad.left + gIdx * groupW + groupW / 2, pad.top + plotH + 8);
      });
    },

    /**
     * Gráfica de Dona/Anillo (Consumo vs Desperdicio vs Ahorro).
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
        ctx.fillStyle = '#5c687e';
        ctx.font = '12px Tahoma, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Sin datos disponibles.', w / 2, h / 2);
        return;
      }

      const cx = w / 2;
      const cy = h / 2;
      const outerR = Math.min(w, h) * 0.42;
      const innerR = outerR * 0.6;
      let startAngle = -Math.PI / 2;

      segments.forEach(function (seg) {
        const slice = (Number(seg.value) / total) * Math.PI * 2;
        const endAngle = startAngle + slice;

        ctx.beginPath();
        ctx.arc(cx, cy, outerR, startAngle, endAngle);
        ctx.arc(cx, cy, innerR, endAngle, startAngle, true);
        ctx.closePath();
        ctx.fillStyle = seg.color || '#1f75e8';
        ctx.fill();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();

        startAngle = endAngle;
      });

      // Centro blanco con borde sutil XP
      ctx.beginPath();
      ctx.arc(cx, cy, innerR - 1, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      ctx.fillStyle = '#002875';
      ctx.font = '700 18px Trebuchet MS, Tahoma, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(opts.centerValue || '', cx, cy - 8);

      ctx.fillStyle = '#5c687e';
      ctx.font = '600 10.5px Tahoma, sans-serif';
      ctx.fillText(opts.centerLabel || '', cx, cy + 12);
    }
  };
})(window);
