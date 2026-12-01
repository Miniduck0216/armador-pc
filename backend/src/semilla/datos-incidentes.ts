// Problemas de prueba que "reportaron" usuarios (para demostrar la recomendación).
// [correo de quien reporta, componente que falló, tipo, qué pasó, pieza que recomienda]
export const REPORTEROS = [
  { nombre: 'Lucía Paredes', correo: 'lucia@ejemplo.com' },
  { nombre: 'Mateo Vera', correo: 'mateo@ejemplo.com' },
];

export const INCIDENTES: [string, string, string, string, string | null][] = [
  ['demo@armadorpc.com', '500 W1', 'falla', 'Se apagaba sola al jugar con la tarjeta gráfica al máximo.', 'CX650M'],
  ['lucia@ejemplo.com', '500 W1', 'falla', 'A los tres meses dejó de encender el equipo.', 'CX650M'],
  ['mateo@ejemplo.com', '500 W1', 'ruido', 'El ventilador zumba mucho cuando el equipo trabaja.', 'HX1500i'],
  ['lucia@ejemplo.com', 'NV2 1 TB', 'rendimiento', 'Copiando archivos grandes la velocidad cae muchísimo.', 'WD Black SN850X 1 TB'],
  ['mateo@ejemplo.com', 'NV2 1 TB', 'rendimiento', 'Los juegos tardan en cargar más que en mi disco anterior.', 'P3 Plus 2 TB'],
  ['lucia@ejemplo.com', 'Core i5-14600K', 'inestabilidad', 'Reinicios al jugar hasta que actualicé la BIOS.', 'Core Ultra 7 265K'],
  ['mateo@ejemplo.com', 'Core i5-14600K', 'sobrecalentamiento', 'Llega a temperaturas muy altas con un disipador sencillo.', 'Core i7-14700K'],
  ['demo@armadorpc.com', 'GeForce RTX 3050 8 GB', 'ruido', 'Los ventiladores hacen ruido incluso sin jugar.', 'Radeon RX 7600'],
];
