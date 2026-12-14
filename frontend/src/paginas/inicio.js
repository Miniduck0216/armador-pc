import { montar } from '../js/layout.js';
import { api } from '../js/api.js';
import { icono } from '../js/iconos.js';
import { $, errorEn } from '../js/util.js';
import { mosaicoCategoria } from '../js/tarjetas.js';

montar('');

// Tarjeta con ícono, título y texto que lleva a otra página
const tarjetaAccion = ([i, t, d, u], modificador = '', flecha = false) =>
  `<a class="tarjeta-accion ${modificador}" href="${u}"><span class="tarjeta-accion__icono">${icono(i, 22)}</span>
    <div><h3 class="tarjeta-accion__titulo">${t}</h3><p class="tarjeta-accion__texto">${d}</p></div>
    ${flecha ? `<span class="tarjeta-accion__flecha">${icono('flecha')}</span>` : ''}</a>`;

const ACCIONES = [
  ['pc', 'Armar pieza por pieza', 'Te recomendamos la mejor pieza para lo que ya elegiste.', '/configurador.html'],
  ['buscar', 'Buscar un componente', 'Precio en cada tienda y lo que comentaron otros usuarios.', '/componentes.html'],
  ['lista', 'Ver mis armados', 'Tus PC guardadas con el precio de hoy.', '/cuenta.html'],
];
$('#acciones-inicio').innerHTML = ACCIONES.map((a) => tarjetaAccion(a, 'tarjeta-accion--compacta', true)).join('');

// Las tres consultas del core (para entender y defender el proyecto)
const CONSULTAS = [
  ['escudo', '1. Compatibilidad', 'Compara la tabla reglas_compatibilidad con las piezas que elegiste: zócalo, memoria, tamaños y fuente.', '/configurador.html'],
  ['varita', '2. Recomendaciones', 'Cruza componentes, ofertas, reglas e incidentes para sugerirte la mejor pieza que encaja con las tuyas.', '/configurador.html'],
  ['alerta', '3. Comentarios al guardar', 'Busca en incidentes si otros usuarios tuvieron problemas con dos piezas de tu armado y te dice por cuál cambiar.', '/cuenta.html'],
];
$('#consultas').innerHTML = CONSULTAS.map((c) => tarjetaAccion(c)).join('');

async function iniciar() {
  try {
    const inicio = await api('/inicio');
    const { referencias, ofertas } = inicio.cifras;
    $('#cifras').innerHTML = [[referencias, 'modelos'], [ofertas, 'precios']]
      .map(([n, t]) => `<div class="heroe__cifra"><b class="heroe__numero">${n}</b><small class="heroe__etiqueta">${t}</small></div>`)
      .join('');
    $('#categorias').innerHTML = inicio.categorias.filter((c) => c.grupo !== 'periferico').map((c) => mosaicoCategoria(c)).join('');
    $('#perifericos').innerHTML = inicio.categorias
      .filter((c) => c.grupo === 'periferico')
      .map((c) => mosaicoCategoria(c, { modificador: 'mosaico--compacto' }))
      .join('');
  } catch (e) {
    errorEn($('#categorias'), e);
  }
}
iniciar();
