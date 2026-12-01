-- Consultas para ver las reglas de compatibilidad de ArmadorPC
-- Ábrelas en DB Browser for SQLite > Ejecutar SQL, sobre backend/armadorpc.db

SELECT id, nombre, tipo, categoriaOrigen || '.' || atributoOrigen AS origen,
       categoriaDestino || '.' || atributoDestino AS destino, margen, activa
FROM reglas_compatibilidad;

-- Regla 1: Zócalo del procesador y la placa madre
SELECT o.nombre AS cpu, o.zocalo,
       d.nombre AS placa, d.zocalo,
       CASE WHEN o.zocalo = d.zocalo
            THEN 'Compatible' ELSE 'No compatible' END AS resultado
FROM componentes o
JOIN categorias co ON co.id = o.categoriaId AND co.codigo = 'CPU'
CROSS JOIN componentes d
JOIN categorias cd ON cd.id = d.categoriaId AND cd.codigo = 'PLACA'
ORDER BY o.zocalo, o.nombre;

-- Regla 2: Tipo de memoria de la placa
SELECT o.nombre AS ram, o.tipoMemoria,
       d.nombre AS placa, d.tipoMemoria,
       CASE WHEN o.tipoMemoria = d.tipoMemoria
            THEN 'Compatible' ELSE 'No compatible' END AS resultado
FROM componentes o
JOIN categorias co ON co.id = o.categoriaId AND co.codigo = 'RAM'
CROSS JOIN componentes d
JOIN categorias cd ON cd.id = d.categoriaId AND cd.codigo = 'PLACA'
ORDER BY o.tipoMemoria, o.nombre;

-- Regla 3: Memoria soportada por el procesador
SELECT o.nombre AS ram, o.tipoMemoria,
       d.nombre AS cpu, d.tipoMemoria,
       CASE WHEN ',' || REPLACE(d.tipoMemoria, '/', ',') || ',' LIKE '%,' || o.tipoMemoria || ',%'
            THEN 'Compatible' ELSE 'No compatible' END AS resultado
FROM componentes o
JOIN categorias co ON co.id = o.categoriaId AND co.codigo = 'RAM'
CROSS JOIN componentes d
JOIN categorias cd ON cd.id = d.categoriaId AND cd.codigo = 'CPU'
ORDER BY o.tipoMemoria, o.nombre;

-- Regla 4: Tamaño de la placa y la caja
SELECT o.nombre AS placa, o.formato,
       d.nombre AS caja, d.formatosSoportados,
       CASE WHEN ',' || REPLACE(d.formatosSoportados, '/', ',') || ',' LIKE '%,' || o.formato || ',%'
            THEN 'Compatible' ELSE 'No compatible' END AS resultado
FROM componentes o
JOIN categorias co ON co.id = o.categoriaId AND co.codigo = 'PLACA'
CROSS JOIN componentes d
JOIN categorias cd ON cd.id = d.categoriaId AND cd.codigo = 'CAJA'
ORDER BY o.formato, o.nombre;

-- Regla 5: Largo de la tarjeta gráfica
SELECT o.nombre AS gpu, o.longitudMm,
       d.nombre AS caja, d.longitudMaxGpuMm,
       CASE WHEN o.longitudMm <= d.longitudMaxGpuMm
            THEN 'Compatible' ELSE 'No compatible' END AS resultado
FROM componentes o
JOIN categorias co ON co.id = o.categoriaId AND co.codigo = 'GPU'
CROSS JOIN componentes d
JOIN categorias cd ON cd.id = d.categoriaId AND cd.codigo = 'CAJA'
ORDER BY o.longitudMm, o.nombre;

-- Regla 6: Zócalo de la refrigeración
SELECT o.nombre AS cpu, o.zocalo,
       d.nombre AS refrig, d.zocalosSoportados,
       CASE WHEN ',' || REPLACE(d.zocalosSoportados, '/', ',') || ',' LIKE '%,' || o.zocalo || ',%'
            THEN 'Compatible' ELSE 'No compatible' END AS resultado
FROM componentes o
JOIN categorias co ON co.id = o.categoriaId AND co.codigo = 'CPU'
CROSS JOIN componentes d
JOIN categorias cd ON cd.id = d.categoriaId AND cd.codigo = 'REFRIG'
ORDER BY o.zocalo, o.nombre;

-- Regla 7: Capacidad de la refrigeración
SELECT o.nombre AS cpu, o.consumoW,
       d.nombre AS refrig, d.capacidadTermicaW,
       CASE WHEN o.consumoW <= d.capacidadTermicaW
            THEN 'Compatible' ELSE 'No compatible' END AS resultado
FROM componentes o
JOIN categorias co ON co.id = o.categoriaId AND co.codigo = 'CPU'
CROSS JOIN componentes d
JOIN categorias cd ON cd.id = d.categoriaId AND cd.codigo = 'REFRIG'
ORDER BY o.consumoW, o.nombre;

-- Regla 8: Potencia de la fuente
SELECT a.id, a.nombre AS armado,
       ROUND(SUM(CASE WHEN cat.codigo <> 'FUENTE' THEN c.consumoW ELSE 0 END) * 1.25) AS necesita_w,
       MAX(CASE WHEN cat.codigo = 'FUENTE' THEN c.potenciaW END) AS fuente_w,
       CASE WHEN MAX(CASE WHEN cat.codigo = 'FUENTE' THEN c.potenciaW END) IS NULL THEN 'Sin fuente (omitida)'
            WHEN MAX(CASE WHEN cat.codigo = 'FUENTE' THEN c.potenciaW END)
                 >= SUM(CASE WHEN cat.codigo <> 'FUENTE' THEN c.consumoW ELSE 0 END) * 1.25
            THEN 'Compatible' ELSE 'No compatible' END AS resultado
FROM armados a
JOIN armado_componentes ac ON ac.armadoId = a.id
JOIN componentes c ON c.id = ac.componenteId
JOIN categorias cat ON cat.id = c.categoriaId
GROUP BY a.id;

-- ============================================================
-- Incidentes: lo que consulta el core al publicar un armado
-- ============================================================

-- 1. Reportes abiertos por componente
SELECT componenteId, COUNT(*) AS reportes
FROM incidentes
WHERE resuelto = 0
GROUP BY componenteId;

-- 2. Reemplazos que recomiendan los usuarios y cuántos votos tiene cada uno
SELECT c.nombre AS pieza_con_problema, r.nombre AS recomiendan, COUNT(*) AS votos
FROM incidentes i
JOIN componentes c ON c.id = i.componenteId
JOIN componentes r ON r.id = i.recomendadoId
WHERE i.resuelto = 0
GROUP BY i.componenteId, i.recomendadoId
ORDER BY votos DESC;

-- 3. Piezas reportadas dentro de cada armado guardado
SELECT a.id, a.nombre AS armado, c.nombre AS pieza, COUNT(i.id) AS reportes
FROM armados a
JOIN armado_componentes ac ON ac.armadoId = a.id
JOIN componentes c ON c.id = ac.componenteId
JOIN incidentes i ON i.componenteId = c.id AND i.resuelto = 0
GROUP BY a.id, c.id
ORDER BY a.id, reportes DESC;
