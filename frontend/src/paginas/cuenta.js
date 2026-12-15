import { montar } from '../js/layout.js';
import { $, api, aviso, borrar, cargando, confirmar, consulta, dinero, enviar, errorEn, esc, fecha, icono, irAIngresar, retrasar, tabla } from '../js/util.js';
import { comentarioEncontrado } from '../js/incidentes.js';

// Mis armados: los PC que guardó el usuario, con el precio de hoy y si alguna combinación tiene comentarios
const sesion = montar('');

// Cambio de precio de un armado desde que se guardó (▼ verde si bajó)
const diferencia = (d) => (d ? `<div class="variacion variacion--${d < 0 ? 'baja' : 'sube'}">${d < 0 ? '▼' : '▲'} ${dinero(Math.abs(d))}</div>` : '');

const estado = (a) =>
  !a.esCompatible
    ? '<span class="insignia insignia--roja">Incompatible</span>'
    : a.combinaciones
      ? `<span class="insignia insignia--amarilla">${a.combinaciones} combinación(es) con comentarios</span>`
      : '<span class="insignia insignia--verde">Sin problemas</span>';

// Buscar en comentarios: cada búsqueda toma un turno, si llega una respuesta vieja se descarta
let turno = 0;
const alBuscar = async () => {
  const t = ++turno;
  const palabra = $('#c-palabra').value.trim();
  const conteo = $('#c-conteo');
  const res = $('#c-resultados');
  if (!$('#c-comentarios').checked) {
    conteo.textContent = '';
    res.innerHTML = '';
    return;
  }
  if (palabra.length < 2) {
    conteo.textContent = '';
    res.innerHTML = '<div class="aviso aviso--info">Escribe al menos 2 letras para buscar en los comentarios.</div>';
    return;
  }
  cargando(res, 3, 90);
  try {
    const encontrados = await api(`/incidentes/buscar${consulta({ palabra, enComentarios: true })}`);
    if (t !== turno) return;
    conteo.textContent = `${encontrados.length} ${encontrados.length === 1 ? 'comentario' : 'comentarios'}`;
    res.innerHTML = encontrados.length
      ? `<ul class="incidentes__reportes">${encontrados.map((i) => comentarioEncontrado(i, palabra)).join('')}</ul>`
      : `<div class="vacio">Ningún comentario contiene «${esc(palabra)}»</div>`;
  } catch (e) {
    if (t === turno) errorEn(res, e);
  }
};
const buscarComentarios = retrasar(alBuscar, 350);
let buscadorListo = false;
function activarBuscador() {
  $('#c-palabra').addEventListener('input', buscarComentarios);
  $('#c-comentarios').addEventListener('change', alBuscar);
  alBuscar();
}

async function cargar() {
  const usuario = await sesion;
  if (!usuario) return irAIngresar();
  // La búsqueda necesita sesión: se activa solo después de comprobarla
  if (!buscadorListo) {
    buscadorListo = true;
    activarBuscador();
  }
  $('#perfil').innerHTML = `<span class="avatar avatar--grande">${esc(usuario.nombre[0].toUpperCase())}</span>
    <div><h1 class="perfil__nombre">${esc(usuario.nombre)}</h1><p class="perfil__datos">${esc(usuario.correo)}${usuario.esAdmin ? ' · Administrador' : ''}</p></div>
    <button class="boton boton--secundario perfil__salir" id="salir">${icono('salir', 16)} Cerrar sesión</button>`;
  $('#salir').addEventListener('click', async () => {
    await enviar('/auth/salir');
    location.href = '/';
  });
  try {
    const armados = await api('/armados');
    $('#contenido').innerHTML = tabla(
      ['Armado', 'Piezas', ['Al guardar', 'derecha'], ['Hoy', 'derecha'], 'Estado', ''],
      armados.map((a) => [
        `<a href="/armado.html?id=${a.id}"><b>${esc(a.nombre)}</b></a><small class="tabla__detalle">${fecha(a.fechaCreacion)}</small>`,
        a.piezas,
        [dinero(a.precioTotal), 'derecha'],
        [`<b>${dinero(a.precioHoy)}</b>${diferencia(a.diferencia)}`, 'derecha'],
        estado(a),
        [`<button class="enlace enlace--peligro" data-borrar="${a.id}">Eliminar</button>`, 'derecha'],
      ]),
      { vacio: 'Todavía no guardas armados. <a href="/configurador.html">Abre el configurador</a> y pulsa «Guardar».' },
    );
  } catch (e) {
    errorEn($('#contenido'), e);
  }
}

document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-borrar]');
  if (!b || !(await confirmar({ titulo: '¿Eliminar este armado?' }))) return;
  try {
    await borrar(`/armados/${b.dataset.borrar}`);
    aviso('Armado eliminado');
    cargar();
  } catch (er) {
    aviso(er.message, 'error');
  }
});

cargar();
