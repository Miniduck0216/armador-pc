// Incidentes: problemas que los usuarios reportan de un componente y
// los reemplazos que el sistema recomienda al publicar un armado.
import { api, enviar, irAIngresar } from './api.js';
import { icono } from './iconos.js';
import { aviso, dinero, errorFormulario, esc, fecha, modal } from './util.js';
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

// Una pieza reportada: sus reportes, los reemplazos que sirven y los que no
function piezaReportada(r, puedeCambiar) {
  const alternativas = r.alternativas.length
    ? `<ul class="incidentes__lista">${r.alternativas
        .map(
          (a) => `<li class="incidentes__alternativa">
            <div class="incidentes__nombre"><a href="/producto.html?id=${a.id}" target="_blank">${esc(a.nombre)}</a>
              <span class="incidentes__detalle">${dinero(a.precio)} · ${diferencia(a.diferencia)}${a.potenciaW ? ` · ${a.potenciaW} W` : a.puntaje ? ` · rendimiento ${a.puntaje}/100` : ''}</span></div>
            ${a.votos ? `<span class="incidentes__votos">${a.votos} usuario(s) lo recomiendan</span>` : '<span class="incidentes__votos incidentes__votos--sistema">Sugerido por el sistema</span>'}
            ${puedeCambiar ? `<button class="boton boton--pequeno boton--violeta" data-cambiar="${r.pieza.id}" data-por="${a.id}">Cambiar</button>` : ''}
          </li>`,
        )
        .join('')}</ul>`
    : '<p class="texto texto--pequeno texto--tenue">Ninguna pieza cumple las condiciones: compatible con tu armado, con stock, sin reportes, hasta ' + dinero(r.precioMaximo) + ' y de la misma potencia.</p>';
  const descartadas = r.descartadas.length
    ? `<ul class="incidentes__lista">${r.descartadas
        .map((d) => `<li class="incidentes__descartada"><b>${esc(d.nombre)}</b> (${d.votos} voto/s) no sirve: ${esc(d.motivo)}</li>`)
        .join('')}</ul>`
    : '';
  return `<article class="incidentes__pieza">
    <header class="incidentes__cabeza">
      <div><span class="incidentes__categoria">${esc(r.pieza.categoria)}</span><h4 class="incidentes__titulo">${esc(r.pieza.marca)} ${esc(r.pieza.nombre)}</h4></div>
      <span class="insignia insignia--roja">${r.reportes} reporte(s)</span>
    </header>
    <ul class="incidentes__reportes">${r.incidentes.map(reporte).join('')}</ul>
    <h5 class="incidentes__subtitulo">Te recomendamos cambiarla por</h5>
    ${alternativas}
    ${descartadas ? `<h5 class="incidentes__subtitulo">Lo que recomendaron otros y no encaja en tu armado</h5>${descartadas}` : ''}
  </article>`;
}

// Piezas reportadas (va dentro de un contenedor con la clase "incidentes")
export const htmlRecomendaciones = (lista, puedeCambiar) => lista.map((r) => piezaReportada(r, puedeCambiar)).join('');
