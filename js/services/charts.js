/* ==========================================================================
   Gota-0 - Motor de Gráficas Retro estilo Microsoft Excel 2000 / Office XP
   Plot area clásica con rejilla nítida, barras 3D biseladas y nodos cuadrados
   ========================================================================== */

(function (global) {
  'use strict';

  const SIMCRA = (global.SIMCRA = global.SIMCRA || {});

  function prepareCanvas(canvas) {
    const parent = canvas.parentElement;
    const width = Math.max(260, ((parent && parent.clientWidth) || 500) - 12);
    const height = Math.max(180, ((parent && parent.clientHeight) || 250) - 12);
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
     * Gráfica de línea retro estilo Excel 2000 / Monitor de Sistema Windows XP.
     */
    drawLineChart: function (canvas, opts) {
      if (!canvas) return;
      const setup = prepareCanvas(canvas);
      const ctx = setup.ctx;
      const w = setup.width;
      const h = setup.height;

      const labels = opts.labels || [];
      const values = opts.values || [];
      const color = opts.color || '#0054e3';
      const unit = opts.unit || 'L';

      if (!values.length) {
        ctx.fillStyle = '#333344';
        ctx.font = 'bold 12px Tahoma, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Sin datos disponibles para graficar.', w / 2, h / 2);
        return;
      }

      const pad = { top: 22, right: 18, bottom: 34, left: 54 };
      const plotW = w - pad.left - pad.right;
      const plotH = h - pad.top - pad.bottom;

      let maxVal = Math.max.apply(null, values);
      if (opts.threshold && opts.threshold > maxVal) maxVal = opts.threshold;
      maxVal = Math.ceil((maxVal * 1.15) / 1000) * 1000 || 100;

      // Área de trazado estilo Excel 2000 (gris plateado / blanco con borde negro 1px)
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(pad.left, pad.top, plotW, plotH);
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1;
      ctx.strokeRect(pad.left + 0.5, pad.top + 0.5, plotW, plotH);

      // Rejilla horizontal y etiquetas Y
      const steps = 4;
      ctx.font = 'bold 10px Tahoma, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';

      for (let i = 0; i <= steps; i++) {
        const val = (maxVal / steps) * i;
        const y = Math.round(pad.top + plotH - (val / maxVal) * plotH) + 0.5;
        ctx.strokeStyle = i === 0 ? '#000000' : '#c0c8d8';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(w - pad.right, y);
        ctx.stroke();

        ctx.fillStyle = '#000000';
        ctx.fillText(formatAxisValue(val, unit), pad.left - 6, y);
      }

      // Línea de umbral RF-13
      if (opts.threshold) {
        const ty = Math.round(pad.top + plotH - (opts.threshold / maxVal) * plotH) + 0.5;
        ctx.save();
        ctx.strokeStyle = '#cc2914';
        ctx.setLineDash([5, 3]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pad.left, ty);
        ctx.lineTo(w - pad.right, ty);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#cc2914';
        ctx.textAlign = 'left';
        ctx.font = 'bold 10px Courier New, monospace';
        ctx.fillText('[' + (opts.thresholdLabel || 'UMBRAL') + ']', pad.left + 6, ty - 8);
      }

      const stepX = values.length > 1 ? plotW / (values.length - 1) : 0;
      const pts = values.map(function (v, idx) {
        const x = values.length > 1 ? pad.left + idx * stepX : pad.left + plotW / 2;
        const y = pad.top + plotH - (v / maxVal) * plotH;
        return { x: x, y: y, v: v, label: labels[idx] || '' };
      });

      // Relleno suave debajo de la línea
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pad.top + plotH);
      pts.forEach(function (p) { ctx.lineTo(p.x, p.y); });
      ctx.lineTo(pts[pts.length - 1].x, pad.top + plotH);
      ctx.closePath();
      ctx.fillStyle = 'rgba(0, 84, 227, 0.14)';
      ctx.fill();

      // Trazo principal
      ctx.beginPath();
      pts.forEach(function (p, i) {
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Marcadores cuadrados clásicos estilo Excel 2000
      const labelStep = Math.max(1, Math.ceil(pts.length / 8));
      pts.forEach(function (p, idx) {
        const isAlert = opts.threshold && p.v > opts.threshold;
        const size = isAlert ? 8 : 6;
        ctx.fillStyle = isAlert ? '#cc2914' : '#ffcc00';
        ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1;
        ctx.strokeRect(p.x - size / 2, p.y - size / 2, size, size);

        if (idx % labelStep === 0 || idx === pts.length - 1) {
          ctx.fillStyle = '#000000';
          ctx.font = 'bold 10px Tahoma, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText(p.label, p.x, pad.top + plotH + 8);
        }
      });
    },

    /**
     * Gráfica de barras 3D biseladas estilo Microsoft Excel 2000 / 2003.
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
        ctx.fillStyle = '#333344';
        ctx.font = 'bold 12px Tahoma, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Sin datos disponibles para graficar.', w / 2, h / 2);
        return;
      }

      const pad = { top: 24, right: 16, bottom: 34, left: 54 };
      const plotW = w - pad.left - pad.right;
      const plotH = h - pad.top - pad.bottom;

      let maxVal = 0;
      datasets.forEach(function (ds) {
        (ds.values || []).forEach(function (v) {
          if (v > maxVal) maxVal = v;
        });
      });
      maxVal = Math.ceil((maxVal * 1.18) / 100) * 100 || 100;

      // Fondo clásico gris Excel 2000
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(pad.left, pad.top, plotW, plotH);
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1;
      ctx.strokeRect(pad.left + 0.5, pad.top + 0.5, plotW, plotH);

      const steps = 4;
      ctx.font = 'bold 10px Tahoma, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let i = 0; i <= steps; i++) {
        const val = (maxVal / steps) * i;
        const y = Math.round(pad.top + plotH - (val / maxVal) * plotH) + 0.5;
        ctx.strokeStyle = i === 0 ? '#000000' : '#c0c8d8';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(w - pad.right, y);
        ctx.stroke();

        ctx.fillStyle = '#000000';
        ctx.fillText(formatAxisValue(val, unit), pad.left - 6, y);
      }

      const groupW = plotW / labels.length;
      const barGap = 8;
      const maxGroupInner = Math.min(groupW * 0.72, 110);
      const barW = Math.max(14, (maxGroupInner - barGap * (datasets.length - 1)) / datasets.length);

      labels.forEach(function (lbl, gIdx) {
        const totalBarsW = datasets.length * barW + (datasets.length - 1) * barGap;
        const startX = pad.left + gIdx * groupW + (groupW - totalBarsW) / 2;

        datasets.forEach(function (ds, dIdx) {
          const val = Number((ds.values || [])[gIdx]) || 0;
          const barH = Math.max(2, (val / maxVal) * plotH);
          const x = Math.round(startX + dIdx * (barW + barGap));
          const y = Math.round(pad.top + plotH - barH);
          const baseColor = ds.color || '#0054e3';

          // Sombra 3D retro a la derecha
          if (val > 0) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
            ctx.fillRect(x + 4, y + 3, barW, Math.max(0, barH - 3));
          }

          // Cuerpo principal con borde negro 1px
          ctx.fillStyle = baseColor;
          ctx.fillRect(x, y, barW, barH);

          // Bisel superior e izquierdo claro
          ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
          ctx.fillRect(x + 1, y + 1, Math.max(1, barW * 0.28), Math.max(0, barH - 2));

          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, barW, barH);

          if (val > 0 && barW >= 16) {
            ctx.fillStyle = '#001a5c';
            ctx.font = 'bold 10px Courier New, monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.fillText(formatAxisValue(val, unit), x + barW / 2, y - 3);
          }
        });

        ctx.fillStyle = '#000000';
        ctx.font = 'bold 10px Tahoma, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(lbl, pad.left + gIdx * groupW + groupW / 2, pad.top + plotH + 8);
      });
    },

    /**
     * Gráfica de Dona Retro con bordes nítidos de 1px negro.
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
        ctx.fillStyle = '#333344';
        ctx.font = 'bold 12px Tahoma, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Sin datos disponibles.', w / 2, h / 2);
        return;
      }

      const cx = w / 2;
      const cy = h / 2;
      const outerR = Math.min(w, h) * 0.42;
      const innerR = outerR * 0.58;
      let startAngle = -Math.PI / 2;

      // Sombra dura retro
      ctx.beginPath();
      ctx.arc(cx + 3, cy + 4, outerR, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
      ctx.fill();

      segments.forEach(function (seg) {
        const slice = (Number(seg.value) / total) * Math.PI * 2;
        const endAngle = startAngle + slice;

        ctx.beginPath();
        ctx.arc(cx, cy, outerR, startAngle, endAngle);
        ctx.arc(cx, cy, innerR, endAngle, startAngle, true);
        ctx.closePath();
        ctx.fillStyle = seg.color || '#0054e3';
        ctx.fill();

        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        startAngle = endAngle;
      });

      ctx.beginPath();
      ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffe8';
      ctx.fill();
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = '#001a5c';
      ctx.font = 'bold 19px Courier New, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(opts.centerValue || '', cx, cy - 7);

      ctx.fillStyle = '#333344';
      ctx.font = 'bold 10px Tahoma, sans-serif';
      ctx.fillText(opts.centerLabel || '', cx, cy + 12);
    }
  };
})(window);
