// Detalle de un armado guardado: piezas, precio de hoy, compatibilidad y
// los comentarios de otros usuarios sobre las combinaciones que tiene (consulta 3).
import { montar } from '../js/layout.js';
import { actualizar, api, borrar, irAIngresar } from '../js/api.js';
import { icono } from '../js/iconos.js';
import { $, aviso, confirmar, dinero, errorEn, esc, fecha, param } from '../js/util.js';
import { estadoCompatibilidad } from '../js/compatibilidad.js';
import { guardarPc } from '../js/estado.js';
import { empezarEdicion } from '../js/edicion.js';
import { listaPiezas } from '../js/tarjetas.js';
import { htmlRecomendaciones } from '../js/incidentes.js';

montar('armar');

// Armado que se está mostrando (lo usan los botones «Cambiar» de las recomendaciones)
let actual = { id: null, ids: [] };

async function iniciar() {
  let d;
  try {
    d = await api(`/armados/${Number(param('id'))}`);
  } catch (e) {
    if (e.estado === 401) return irAIngresar();
    $('#cabecera').innerHTML = '';
    return errorEn($('#cuerpo'), e.estado === 404 ? new Error('Este armado no existe o no es tuyo.') : e);
  }
  const { armado: a, resumen: r, diferencia, puedeEditar, recomendaciones } = d;
  actual = { id: a.id, ids: r.piezas.map((p) => p.id) };
  document.title = `${a.nombre} · ArmadorPC`;

  const botones = [
    puedeEditar ? `<button class="boton" id="editar">${icono('pc', 16)} Editar piezas</button>` : '',
    `<button class="boton boton--secundario" id="abrir">${icono('pc', 16)} Abrir en el configurador</button>`,
    puedeEditar ? `<button class="boton boton--peligro" id="eliminar">${icono('basura', 16)} Eliminar</button>` : '',
  ].join('');

  $('#cabecera').innerHTML = `
    <div class="cabecera-pagina__migas"><a class="cabecera-pagina__miga" href="/">Inicio</a> / <a class="cabecera-pagina__miga" href="/cuenta.html">Mis armados</a> / ${esc(a.nombre)}</div>
    <div class="fila fila--entre">
      <div><h1>${esc(a.nombre)}</h1>
        <p class="cabecera-pagina__texto">Guardado el ${fecha(a.fechaCreacion)} por ${dinero(a.precioTotal)}${puedeEditar ? '' : ` · de ${esc(a.dueno ?? '')}`}</p>
      </div>
      <div class="cabecera-pagina__acciones">${botones}</div>
    </div>`;

  const c = r.compatibilidad;
  const cambio = diferencia
    ? `<div class="variacion variacion--${diferencia < 0 ? 'baja' : 'sube'} resumen-armado__cambio">${diferencia < 0 ? '▼ Bajó' : '▲ Subió'} ${dinero(Math.abs(diferencia))} desde que lo guardaste</div>`
    : '<div class="texto texto--tenue texto--pequeno">Mismo precio que cuando lo guardaste</div>';
  const comentarios = recomendaciones.length
    ? `<section class="caja caja--pila resumen-armado__incidentes">
        <h3>Combinaciones con comentarios de otros usuarios</h3>
        <div class="incidentes"><p class="texto texto--tenue texto--pequeno">Todas las piezas sugeridas son compatibles con el armado. Si alguna se sale del rango de precio o de potencia, la tarjeta lo indica.</p>
        ${htmlRecomendaciones(recomendaciones, puedeEditar)}</div></section>`
    : `<div class="aviso aviso--exito resumen-armado__incidentes">${icono('escudo', 16)} Nadie ha comentado problemas con las combinaciones de este armado.</div>`;

  $('#cuerpo').innerHTML = `
    <div>${listaPiezas(r.piezas)}${comentarios}</div>
    <aside class="resumen-armado">
      <div class="caja caja--sombra caja--pila">
        <span class="seccion__antetitulo resumen-armado__etiqueta">Precio de hoy</span>
        <div class="resumen-armado__total">${dinero(r.total)}</div>
        ${cambio}
        ${estadoCompatibilidad(c.esCompatible ? 'ok' : 'mal', c.esCompatible ? 'Compatible' : `${c.errores.length} problema(s)`)}
        <div class="datos datos--dos">
          <div class="datos__dato"><small class="datos__etiqueta">Consumo</small><b class="datos__valor">${r.consumo} W</b></div>
          <div class="datos__dato"><small class="datos__etiqueta">Rendimiento</small><b class="datos__valor">${r.rendimiento?.puntaje ?? 0}/100</b></div>
        </div>
        ${r.rendimiento ? `<p class="texto texto--pequeno"><b>${esc(r.rendimiento.nivel)}:</b> ${esc(r.rendimiento.descripcion)}</p>` : ''}
      </div>
      ${c.errores.length ? `<div class="aviso aviso--error">${c.errores.map(esc).join('<br>')}</div>` : ''}
    </aside>`;

  const abrirConfigurador = (editar) => {
    guardarPc(Object.fromEntries(r.piezas.map((p) => [p.categoria, p.id])));
    if (editar) empezarEdicion(a.id, a.nombre); // al guardar se actualiza este mismo armado
    location.href = '/configurador.html';
  };
  $('#abrir').addEventListener('click', () => abrirConfigurador(false));
  $('#editar')?.addEventListener('click', () => abrirConfigurador(true));
  $('#eliminar')?.addEventListener('click', async () => {
    if (!(await confirmar({ titulo: '¿Eliminar este armado?', mensaje: `Se borrará «${a.nombre}». No se puede deshacer.` }))) return;
    try {
      await borrar(`/armados/${a.id}`);
      location.href = '/cuenta.html';
    } catch (e) {
      aviso(e.message, 'error');
    }
  });
}

// «Cambiar»: reemplaza la pieza comentada por la recomendada y guarda el armado
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-cambiar]');
  if (!b || !actual.id) return;
  const piezas = actual.ids.map((id) => (id === Number(b.dataset.cambiar) ? Number(b.dataset.por) : id));
  b.disabled = true;
  try {
    await actualizar(`/armados/${actual.id}/piezas`, { piezas }, 'PUT');
    aviso('Pieza cambiada. Tu armado sigue siendo compatible.');
    iniciar();
  } catch (er) {
    b.disabled = false;
    aviso(er.message, 'error');
  }
});

iniciar();
