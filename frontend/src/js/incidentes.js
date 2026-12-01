// Incidentes: problemas que los usuarios reportan de un componente y
// los reemplazos que el sistema recomienda al publicar un armado.
import { api, enviar, irAIngresar } from './api.js';
import { icono } from './iconos.js';
import { aviso, dinero, errorFormulario, esc, fecha, imagen, modal } from './util.js';
import { usuario } from './layout.js';

// Mismos tipos que el backend (incidente.entity.ts)
export const TIPOS = {
  falla: 'Dejó de funcionar',
  inestabilidad: 'Reinicios o pantallazos',
  sobrecalentamiento: 'Se calienta demasiado',
  rendimiento: 'Rinde menos de lo esperado',
  ruido: 'Hace mucho ruido',
};

// Un reporte: quién, qué pasó y qué recomienda
export const reporte = (i) => `
  <li class="incidentes__reporte ${i.resuelto ? 'incidentes__reporte--resuelto' : ''}">
    <span class="incidentes__tipo">${esc(i.nombreTipo)}${i.resuelto ? ' · resuelto' : ''}</span>
    <p class="incidentes__texto">“${esc(i.descripcion)}”</p>
    <span class="incidentes__autor">${esc(i.usuario)} · ${fecha(i.fecha)}${i.recomendado ? ` · recomienda <a href="/producto.html?id=${i.recomendado.id}">${esc(i.recomendado.nombre)}</a>` : ''}</span>
  </li>`;

// Lista de reportes de un componente (ficha del producto)
export function bloqueIncidentes(lista) {
  const abiertos = lista.filter((i) => !i.resuelto).length;
  const resumen = lista.length
    ? `<div class="aviso ${abiertos ? 'aviso--alerta' : 'aviso--exito'}">${abiertos ? `${abiertos} usuario(s) reportaron problemas con este componente.` : 'Los problemas reportados ya están resueltos.'}</div>`
    : '<p class="texto texto--tenue">Nadie ha reportado problemas con este componente.</p>';
  return `<div class="incidentes">${resumen}
    ${lista.length ? `<ul class="incidentes__reportes">${lista.map(reporte).join('')}</ul>` : ''}
    <p><button class="boton boton--secundario" id="reportar-incidente">${icono('alerta', 16)} Reportar un problema</button></p></div>`;
}

// Ventana para que el usuario cuente qué le pasó y por cuál pieza lo cambiaría
export async function pedirIncidente(componente, alTerminar) {
  if (!usuario()) return irAIngresar();
  // Piezas de la misma categoría para recomendar
  const opciones = (await api(`/configurador/opciones?categoria=${componente.categoria}`)).filter((o) => o.id !== componente.id);
  const m = modal({
    titulo: `Reportar un problema · ${componente.nombre}`,
    ancho: 560,
    contenido: `<form class="formulario">
      <div class="aviso aviso--error" data-error hidden></div>
      <label class="formulario__campo"><span class="formulario__etiqueta">¿Qué pasó?</span>
        <select name="tipo" required>${Object.entries(TIPOS).map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>
      <label class="formulario__campo"><span class="formulario__etiqueta">Cuéntalo</span>
        <textarea name="descripcion" rows="3" minlength="10" maxlength="300" required placeholder="Por ejemplo: se apagaba al jugar con la gráfica al máximo"></textarea></label>
      <label class="formulario__campo"><span class="formulario__etiqueta">¿Por cuál lo cambiarías? (opcional)</span>
        <select name="recomendadoId"><option value="">No recomiendo ninguno</option>${opciones.map((o) => `<option value="${o.id}">${esc(o.nombre)} · ${dinero(o.precio)}</option>`).join('')}</select></label>
      <p class="formulario__ayuda">Tu reporte se usa para recomendar cambios a otros usuarios cuando publican su armado.</p>
      <button class="boton boton--violeta">Enviar reporte</button>
    </form>`,
  });
  const form = m.cuerpo.querySelector('form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const r = await enviar(`/componentes/${componente.id}/incidentes`, {
        tipo: form.tipo.value,
        descripcion: form.descripcion.value.trim(),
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

// ---------- Recomendaciones al publicar un armado ----------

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
    : '<p class="texto texto--pequeno texto--tenue">No hay otra pieza compatible con tu armado, con stock y sin reportes.</p>';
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
      <span class="insignia insignia--roja">${r.reportes} reporte(s)</span>
    </header>
    <ul class="incidentes__reportes">${r.incidentes.map(reporte).join('')}</ul>
    <h5 class="incidentes__subtitulo">Cámbiala por una de estas piezas</h5>
    ${opciones}
    ${descartadas}
  </article>`;
}

// Piezas reportadas (va dentro de un contenedor con la clase "incidentes")
export const htmlRecomendaciones = (lista, puedeCambiar) => lista.map((r) => piezaReportada(r, puedeCambiar)).join('');
