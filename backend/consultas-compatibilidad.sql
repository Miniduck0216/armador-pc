-- Consultas del core de ArmadorPC (las mismas que hace el servidor)
-- Ábrelas en DB Browser for SQLite > Ejecutar SQL, sobre backend/armadorpc.db (con el backend apagado)

-- ============================================================
-- CONSULTA 1: compatibilidad (reglas_compatibilidad × componentes)
-- ============================================================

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
-- CONSULTA 2: recomendaciones en vivo
-- Piezas de una categoría (aquí placas) con su mejor precio y cuántos comentarios
-- tienen con las piezas ya elegidas (aquí el procesador id 1). Cambia los números para probar.
-- La compatibilidad de cada una la decide la consulta 1 (en el servidor se combinan las dos).
-- ============================================================
SELECT c.id, c.marca || ' ' || c.nombre AS pieza, c.zocalo,
       MIN(o.precio) AS mejor_precio,
       (SELECT COUNT(*) FROM incidentes i
         WHERE i.resuelto = 0
           AND ((i.componenteId = c.id AND i.conComponenteId IN (1))
             OR (i.conComponenteId = c.id AND i.componenteId IN (1)))) AS comentarios_con_mis_piezas
FROM componentes c
JOIN categorias k ON k.id = c.categoriaId AND k.codigo = 'PLACA'
LEFT JOIN ofertas o ON o.componenteId = c.id AND o.enStock = 1
GROUP BY c.id
ORDER BY comentarios_con_mis_piezas, mejor_precio;

-- ============================================================
-- CONSULTA 3: comentarios al guardar un armado
-- Pares de piezas del mismo armado que otro usuario comentó, y por cuál recomienda cambiar
-- ============================================================
SELECT a.id AS armado, p.nombre AS pieza, con.nombre AS con_pieza, i.tipo, i.descripcion,
       u.nombre AS usuario, r.nombre AS recomienda
FROM armados a
JOIN armado_componentes ap ON ap.armadoId = a.id
JOIN armado_componentes ac ON ac.armadoId = a.id
JOIN incidentes i ON i.componenteId = ap.componenteId AND i.conComponenteId = ac.componenteId AND i.resuelto = 0
JOIN componentes p ON p.id = i.componenteId
JOIN componentes con ON con.id = i.conComponenteId
JOIN usuarios u ON u.id = i.usuarioId
LEFT JOIN componentes r ON r.id = i.recomendadoId
ORDER BY a.id;

-- Votos: por cuáles piezas recomiendan cambiar cada componente
SELECT c.nombre AS pieza_comentada, r.nombre AS recomiendan, COUNT(*) AS votos
FROM incidentes i
JOIN componentes c ON c.id = i.componenteId
JOIN componentes r ON r.id = i.recomendadoId
WHERE i.resuelto = 0
GROUP BY i.componenteId, i.recomendadoId
ORDER BY votos DESC;
