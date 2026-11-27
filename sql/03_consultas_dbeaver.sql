-- ============================================================================
-- SIMCRA - Consultas Útiles para Administración en DBeaver
-- Abre este archivo desde DBeaver conectado a tu base PostgreSQL de Render
-- ============================================================================

-- 1. Ver el nivel más reciente y litros disponibles de cada cisterna
SELECT * FROM vw_nivel_actual_cisternas;

-- 2. Resumen mensual de consumo y litros promedio por alumno/día (base 1,200)
SELECT
    periodo,
    dias_registrados,
    total_litros,
    promedio_diario_litros,
    ROUND(promedio_diario_litros / 1200.0, 2) AS litros_por_alumno_dia
FROM vw_resumen_mensual_consumo;

-- 3. Gasto mensual en compra de pipas
SELECT * FROM vw_gasto_mensual_pipas;

-- 4. Zonas problemáticas con más fugas y tiempo promedio de atención (horas)
SELECT * FROM vw_fugas_por_zona;

-- 5. Fugas pendientes o en proceso priorizadas
SELECT folio, ubicacion, tipo, prioridad, estado, fecha_reporte, usuario_reporta
FROM fuga
WHERE estado <> 'Atendida'
ORDER BY CASE prioridad WHEN 'Alta' THEN 1 WHEN 'Media' THEN 2 ELSE 3 END, fecha_reporte DESC;

-- 6. Bitácora de auditoría reciente (RF-20)
SELECT id_bitacora, fecha, usuario, rol, modulo, accion, detalle
FROM bitacora
ORDER BY id_bitacora DESC
LIMIT 30;
