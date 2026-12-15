import { api, aviso, dinero, enviar, errorFormulario, esc, fecha, icono, imagen, irAIngresar, modal } from './util.js';
import { usuario } from './layout.js';

// Comentarios (tabla incidentes): lo que los usuarios cuentan que pasó con un componente
// al usarlo junto con otro, y los reemplazos que el sistema recomienda al guardar un armado.
// Mismos tipos que el backend (incidente.entity.ts)
export const TIPOS = {
  falla: 'Dejó de funcionar',
  inestabilidad: 'Reinicios o pantallazos',
  sobrecalentamiento: 'Se calienta demasiado',
  rendimiento: 'Rinde menos de lo esperado',
  ruido: 'Hace mucho ruido',
};

const nombre = (c) => esc(`${c.marca} ${c.nombre}`);

// Un comentario: quién, qué pasó, con qué otra pieza y qué recomienda.
// En la ficha de una pieza, "otra" es la pieza del par que no es la que se está viendo.
// Con una palabra (filtro de la ficha), esa palabra se resalta en la descripción.
export const reporte = (i, idActual = i.componente.id, palabra = '') => {
  const otra = i.componente.id === idActual ? i.conComponente : i.componente;
  return `
  <li class="incidentes__reporte incidentes__reporte--${esc(i.tipo)} ${i.resuelto ? 'incidentes__reporte--resuelto' : ''}">
    <span class="incidentes__tipo">${esc(i.nombreTipo)}${otra ? ` · con <a href="/producto.html?id=${otra.id}">${nombre(otra)}</a>` : ''}${i.resuelto ? ' · resuelto' : ''}</span>
    <p class="incidentes__texto">“${resaltar(i.descripcion, palabra)}”</p>
    <span class="incidentes__autor">${esc(i.usuario)} · ${fecha(i.fecha)}${i.recomendado ? ` · recomienda cambiar ${esc(i.componente.nombre)} por <a href="/producto.html?id=${i.recomendado.id}">${nombre(i.recomendado)}</a>` : ''}</span>
  </li>`;
};

// Quita tildes y pasa a minúsculas, igual que el backend al buscar por palabra
const plano = (texto) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// Marca la palabra dentro del texto sin importar tildes ni mayúsculas ("critico" marca "Crítico").
// Cada trozo se escapa con esc() y solo después se envuelve en <mark>, así el texto nunca se interpreta como HTML.
export function resaltar(texto, palabra) {
  texto = String(texto ?? '');
  const buscada = plano(String(palabra ?? ''));
  if (!buscada) return esc(texto);
  // Texto sin tildes y, por cada carácter suyo, en qué posición del original empieza
  let normal = '';
  const origen = [];
  for (let i = 0; i < texto.length; ) {
    const letra = String.fromCodePoint(texto.codePointAt(i));
    const sinTilde = plano(letra);
    for (let k = 0; k < sinTilde.length; k++) origen.push(i);
    normal += sinTilde;
    i += letra.length;
  }
  origen.push(texto.length);
  let html = '';
  let ultimo = 0;
  for (let pos = normal.indexOf(buscada); pos !== -1; pos = normal.indexOf(buscada, pos + buscada.length)) {
    const inicio = origen[pos];
    const fin = origen[pos + buscada.length];
    html += `${esc(texto.slice(ultimo, inicio))}<mark class="resaltado">${esc(texto.slice(inicio, fin))}</mark>`;
    ultimo = fin;
  }
  return html + esc(texto.slice(ultimo));
}

// Comentario encontrado al buscar por palabra: tipo, pieza que falló, con cuál pasó y quién lo contó
export const comentarioEncontrado = (i, palabra) => `
  <li class="incidentes__reporte incidentes__reporte--${esc(i.tipo)} ${i.resuelto ? 'incidentes__reporte--resuelto' : ''}">
    <span class="incidentes__tipo">${esc(i.nombreTipo)} · <a href="/producto.html?id=${Number(i.componente.id)}">${nombre(i.componente)}</a>${i.conComponente ? ` con <a href="/producto.html?id=${Number(i.conComponente.id)}">${nombre(i.conComponente)}</a>` : ''}</span>
    <p class="incidentes__texto">“${resaltar(i.descripcion, palabra)}”</p>
    <span class="incidentes__autor">${esc(i.usuario)} · ${fecha(i.fecha)} · ${i.resuelto ? 'Resuelto' : 'Sin resolver'}</span>
  </li>`;

// Choque: el comentario de otro usuario sobre dos piezas que tienes juntas
export const choque = (c) => `
  <li class="incidentes__reporte incidentes__reporte--${esc(c.clave)}">
    <span class="incidentes__tipo">${esc(c.tipo)} · con tu ${esc(c.conNombre)}</span>
    <p class="incidentes__texto">“${esc(c.descripcion)}”</p>
    <span class="incidentes__autor">${esc(c.usuario)}</span>
  </li>`;

// Lista de comentarios de la ficha; con palabra, la resalta en cada uno
export const listaReportes = (lista, idActual, palabra = '') =>
  `<ul class="incidentes__reportes">${lista.map((i) => reporte(i, idActual, palabra)).join('')}</ul>`;

// Lista de reportes de un componente (ficha del producto).
// Si hay comentarios, encima de la lista va el filtro por palabra y la lista queda en [data-lista-comentarios] para reemplazarla.
export function bloqueIncidentes(lista, idActual) {
  const abiertos = lista.filter((i) => !i.resuelto).length;
  const resumen = lista.length
    ? `<div class="aviso ${abiertos ? 'aviso--alerta' : 'aviso--exito'}">${abiertos ? `${abiertos} usuario(s) comentaron problemas al usar este componente con otra pieza.` : 'Los problemas comentados ya están resueltos.'}</div>`
    : '<p class="texto texto--tenue">Nadie ha comentado problemas con este componente.</p>';
  const filtro = lista.length
    ? `<div class="incidentes__filtro">
        <label class="formulario__campo incidentes__palabra"><input type="search" id="palabra-comentarios" placeholder="Buscar en los comentarios, p. ej. crítico" aria-label="Palabra a buscar en los comentarios" maxlength="50"></label>
        <label class="formulario__casilla"><input type="checkbox" id="en-comentarios"> Buscar en comentarios</label>
      </div>`
    : '';
  return `<div class="incidentes">${resumen}${filtro}
    ${lista.length ? `<div class="pila pila--chica" data-lista-comentarios>${listaReportes(lista, idActual)}</div>` : ''}
    <p><button class="boton boton--secundario" id="reportar-incidente">${icono('alerta', 16)} Comentar un problema</button></p></div>`;
}

// Ventana para contar qué pasó, con qué otra pieza y por cuál la cambiaría.
// El desplegable de piezas depende de la categoría elegida y marca las que son compatibles.
export async function pedirIncidente(componente, categorias, alTerminar) {
  if (!usuario()) return irAIngresar();
  const opciones = (await api(`/configurador/opciones?categoria=${componente.categoria}`)).filter((o) => o.id !== componente.id);
  const otras = categorias.filter((c) => c.codigo !== componente.categoria);
  const m = modal({
    titulo: `Comentar un problema · ${componente.nombre}`,
    ancho: 580,
    contenido: `<form class="formulario">
      <div class="aviso aviso--error" data-error hidden></div>
      <label class="formulario__campo"><span class="formulario__etiqueta">¿Qué pasó?</span>
        <select name="tipo" required>${Object.entries(TIPOS).map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>
      <div class="formulario__dos">
        <label class="formulario__campo"><span class="formulario__etiqueta">¿Con qué otra pieza?</span>
          <select name="conCategoria"><option value="">Elige la categoría</option>${otras.map((c) => `<option value="${c.codigo}">${esc(c.nombre)}</option>`).join('')}</select></label>
        <label class="formulario__campo"><span class="formulario__etiqueta">Modelo</span>
          <select name="conComponenteId" disabled><option value="">Primero la categoría</option></select></label>
      </div>
      <label class="formulario__campo"><span class="formulario__etiqueta">Cuéntalo</span>
        <textarea name="descripcion" rows="3" minlength="10" maxlength="300" required placeholder="Por ejemplo: se apagaba al jugar con esa tarjeta gráfica al máximo"></textarea></label>
      <label class="formulario__campo"><span class="formulario__etiqueta">¿Por cuál lo cambiarías? (opcional)</span>
        <select name="recomendadoId"><option value="">No recomiendo ninguno</option>${opciones.map((o) => `<option value="${o.id}">${esc(o.nombre)} · ${dinero(o.precio)}</option>`).join('')}</select></label>
      <p class="formulario__ayuda">Tu comentario se usa para avisar a otros cuando eligen esa misma combinación.</p>
      <button class="boton boton--violeta">Enviar comentario</button>
    </form>`,
  });
  const form = m.cuerpo.querySelector('form');
  form.conCategoria.addEventListener('change', async () => {
    const lista = form.conComponenteId;
    lista.disabled = !form.conCategoria.value;
    if (!form.conCategoria.value) return (lista.innerHTML = '<option value="">Primero la categoría</option>');
    const piezas = await api(`/configurador/opciones?categoria=${form.conCategoria.value}&piezas=${componente.id}`);
    lista.innerHTML = piezas.map((o) => `<option value="${o.id}">${esc(o.nombre)}${o.compatible ? '' : ' (no compatible)'}</option>`).join('');
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const r = await enviar(`/componentes/${componente.id}/incidentes`, {
        tipo: form.tipo.value,
        descripcion: form.descripcion.value.trim(),
        conComponenteId: form.conComponenteId.value || null,
        recomendadoId: form.recomendadoId.value || null,
      });
      m.cerrar();
      aviso(r.mensaje);
      alTerminar?.();
    } catch (er) {
      errorFormulario(form.querySelector('[data-error]'), er.message);
    }
  });
}

// ---------- Recomendaciones al guardar un armado (consulta 3) ----------

const diferencia = (d) =>
  d === 0 ? 'mismo precio' : `<span class="incidentes__diferencia incidentes__diferencia--${d < 0 ? 'baja' : 'sube'}">${d < 0 ? '−' : '+'}${dinero(Math.abs(d))}</span>`;

// Dato de potencia: vatios para las fuentes, puntaje de rendimiento para el resto
const potencia = (x) => (x.potenciaW ? `${x.potenciaW} W` : x.puntaje ? `Rendimiento ${x.puntaje}/100` : '');

// Tarjeta de una pieza para cambiar: foto, precio, potencia, votos y botón
function tarjetaOpcion(a, idActual, puedeCambiar) {
  const etiqueta = a.votos
    ? `<span class="incidentes__votos">${a.votos} usuario(s) la recomiendan</span>`
    : '<span class="incidentes__votos incidentes__votos--sistema">Sugerida por el sistema</span>';
  return `<li class="incidentes__opcion ${a.motivo ? 'incidentes__opcion--descartada' : ''}">
    <a class="incidentes__foto-enlace" href="/producto.html?id=${a.id}" target="_blank">${imagen(a.imagen, a.nombre, 'incidentes__foto')}</a>
    <a class="incidentes__nombre" href="/producto.html?id=${a.id}" target="_blank">${esc(a.nombre)}</a>
    <span class="incidentes__precio">${dinero(a.precio)} <small>${diferencia(a.diferencia)}</small></span>
    <span class="incidentes__detalle">${potencia(a)}</span>
    ${etiqueta}
    ${a.motivo ? `<span class="incidentes__nota incidentes__nota--bloqueo">${esc(a.motivo)}</span>` : ''}
    ${a.ajuste ? `<span class="incidentes__nota">${esc(a.ajuste)}</span>` : ''}
    ${!a.motivo && puedeCambiar ? `<button class="boton boton--pequeno boton--violeta incidentes__cambiar" data-cambiar="${idActual}" data-por="${a.id}">${icono('actualizar', 14)} Cambiar</button>` : ''}
  </li>`;
}

// Una pieza reportada: qué dijeron los usuarios y las piezas por las que se puede cambiar
function piezaReportada(r, puedeCambiar) {
  const p = r.pieza;
  const opciones = r.alternativas.length
    ? `<ul class="incidentes__opciones">${r.alternativas.map((a) => tarjetaOpcion(a, p.id, puedeCambiar)).join('')}</ul>`
    : '<p class="texto texto--pequeno texto--tenue">No hay otra pieza compatible con tu armado, con stock y sin comentarios con tus piezas.</p>';
  const descartadas = r.descartadas.length
    ? `<h5 class="incidentes__subtitulo">Recomendadas por otros usuarios, pero no encajan en tu armado</h5>
       <ul class="incidentes__opciones">${r.descartadas.map((d) => tarjetaOpcion(d, p.id, false)).join('')}</ul>`
    : '';
  return `<article class="incidentes__pieza">
    <header class="incidentes__cabeza">
      ${imagen(p.imagen, p.nombre, 'incidentes__foto incidentes__foto--actual')}
      <div class="incidentes__actual">
        <span class="incidentes__categoria">${esc(p.categoria)} · tu pieza actual</span>
        <h4 class="incidentes__titulo">${esc(p.marca)} ${esc(p.nombre)}</h4>
        <span class="incidentes__detalle">${[dinero(p.precio), potencia(p)].filter(Boolean).join(' · ')}</span>
      </div>
      <span class="insignia insignia--roja">${r.choques.length} comentario(s)</span>
    </header>
    <ul class="incidentes__reportes">${r.choques.map(choque).join('')}</ul>
    <h5 class="incidentes__subtitulo">Cámbiala por una de estas piezas</h5>
    ${opciones}
    ${descartadas}
  </article>`;
}

// Piezas reportadas (va dentro de un contenedor con la clase "incidentes")
export const htmlRecomendaciones = (lista, puedeCambiar) => lista.map((r) => piezaReportada(r, puedeCambiar)).join('');
