

// Comentarios de prueba: lo que "reportaron" otros usuarios al usar una pieza junto con otra.
// Para cada componente del catálogo se elige una pieza de otra categoría que encaje con él
// y se escribe uno de estos textos ({otro} se cambia por el nombre de esa pieza).

export const REPORTEROS = [
  { nombre: 'Lucía Paredes', correo: 'lucia@ejemplo.com' },
  { nombre: 'Mateo Vera', correo: 'mateo@ejemplo.com' },
  { nombre: 'Camila Torres', correo: 'camila@ejemplo.com' },
  { nombre: 'Diego Salazar', correo: 'diego@ejemplo.com' },
  { nombre: 'Valeria Ruiz', correo: 'valeria@ejemplo.com' },
];

// categoría → [categoría de la otra pieza, tipo de problema, texto]
export const PLANTILLAS: Record<string, [string, string, string][]> = {
  CPU: [
    ['PLACA', 'inestabilidad', 'Con la {otro} no arrancaba hasta que actualicé la BIOS.'],
    ['REFRIG', 'sobrecalentamiento', 'Con el {otro} llegaba a un nivel crítico de temperatura jugando.'],
  ],
  PLACA: [
    ['RAM', 'rendimiento', 'No reconocía la {otro} a su velocidad completa; tuve que activar el perfil a mano.'],
    ['CPU', 'inestabilidad', 'Con el {otro} se reiniciaba al cargar juegos pesados; un problema crítico.'],
  ],
  REFRIG: [
    ['CAJA', 'ruido', 'En la {otro} quedaba muy justo y vibraba contra el panel.'],
    ['CPU', 'sobrecalentamiento', 'No alcanzó para enfriar el {otro} en sesiones largas.'],
  ],
  RAM: [
    ['PLACA', 'inestabilidad', 'En la {otro} daba pantallazos azules con el perfil de velocidad activado.'],
  ],
  GPU: [
    ['FUENTE', 'falla', 'Fallo crítico: con la fuente {otro} el equipo se apagaba en juegos exigentes.'],
    ['CAJA', 'sobrecalentamiento', 'En la {otro} se calentaba mucho por el poco flujo de aire.'],
  ],
  ALMAC: [
    ['PLACA', 'rendimiento', 'En la {otro} iba más lento de lo anunciado en la segunda ranura.'],
  ],
  FUENTE: [
    ['GPU', 'ruido', 'Con la {otro} hacía un zumbido fuerte cuando jugaba.'],
    ['GPU', 'falla', 'Error crítico: con la {otro} a máxima carga se apagó dos veces.'],
  ],
  CAJA: [
    ['GPU', 'sobrecalentamiento', 'La {otro} entraba muy justa y tapaba la ventilación.'],
    ['REFRIG', 'ruido', 'Con el {otro} los ventiladores sonaban demasiado.'],
  ],
  MONITOR: [['GPU', 'falla', 'Con la {otro} parpadeaba a la frecuencia máxima.']],
  RATON: [['TECLADO', 'falla', 'Junto con el {otro} en el mismo receptor se desconectaba a ratos.']],
  TECLADO: [['RATON', 'falla', 'Con el {otro} conectado al mismo concentrador perdía pulsaciones.']],
  ALTAVOZ: [['MONITOR', 'ruido', 'Conectados al {otro} se escuchaba un zumbido de fondo.']],
};
