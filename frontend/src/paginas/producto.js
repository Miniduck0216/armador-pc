// Ficha de un componente: precio en cada tienda, especificaciones y comentarios de otros usuarios
import { montar } from '../js/layout.js';
import { api } from '../js/api.js';
import { icono } from '../js/iconos.js';
import { $, aviso, dinero, errorEn, esc, imagen, insigniaGama, param, tabla } from '../js/util.js';
import { activarTarjetas, chips, tarjetaProducto } from '../js/tarjetas.js';
import { leerPc, ponerEnPc } from '../js/estado.js';
import { bloqueIncidentes, pedirIncidente } from '../js/incidentes.js';

const sesion = montar('componentes');
const id = Number(param('id'));

function cabecera(d, comentarios) {
  const p = d.producto;
  const stock = p.hayStock ? '<span class="insignia insignia--verde">Con stock</span>' : p.tieneOfertas ? '<span class="insignia insignia--roja">Sin stock</span>' : '';
  const precio = p.tieneOfertas
    ? `<div class="ficha__precio"><strong class="ficha__monto">${dinero(p.precio)}</strong><span class="texto texto--tenue">mejor precio hoy</span></div>
       <div class="texto texto--tenue texto--pequeno">Entre tiendas: ${dinero(d.rango?.min)} – ${dinero(d.rango?.max)} · Referencia ${dinero(p.precioReferencia)}</div>`
    : `<div class="ficha__precio"><strong class="ficha__monto ficha__monto--referencia">${dinero(p.precioReferencia)}</strong><span class="texto texto--tenue">precio de referencia</span></div>`;
  return `
    <div class="ficha__galeria">
      ${imagen(p.imagen, p.nombreCompleto, 'ficha__imagen')}
      <div class="ficha__credito">${esc(p.imagenCredito ?? '')}</div>
    </div>
    <div>
      <div class="fila">${insigniaGama(p.gama)}<span class="insignia insignia--gris">${esc(d.categoria.nombre)}</span>${stock}</div>
      <h1 class="ficha__titulo">${esc(p.nombreCompleto)}</h1>
      <a class="texto texto--pequeno" href="#comentarios">${comentarios ? `${comentarios} comentario(s) de otros usuarios` : 'Sin comentarios de problemas'}</a>
      ${p.destacados?.length ? `<div class="ficha__chips">${chips(p.destacados)}</div>` : ''}
      ${precio}
      <div class="fila">
        <button class="boton boton--violeta" id="agregar">${icono('mas')} ${leerPc()[d.categoria.codigo] === p.id ? 'Ya está en tu PC' : 'Añadir a mi PC'}</button>
      </div>
    </div>`;
}

function tablaOfertas(ofertas) {
  if (!ofertas.length) return '<div class="vacio">Ninguna tienda lo tiene; se usa el precio de referencia.</div>';
  const filas = ofertas.map((o) => ({
    modificador: o.esMejor ? 'destacada' : '',
    celdas: [
      `<div class="oferta-tienda"><span class="tienda-fila__color" style="background:${esc(o.tienda.color)}"></span>
        <div>${esc(o.tienda.nombre)}${o.esMejor ? ' <span class="insignia insignia--amarilla">Mejor</span>' : ''}</div></div>`,
      o.enStock ? '<span class="insignia insignia--verde">En stock</span>' : '<span class="insignia insignia--roja">Agotado</span>',
      [`<b>${dinero(o.precio)}</b>`, 'derecha'],
    ],
  }));
  return `${tabla(['Tienda', 'Disponibilidad', ['Precio', 'derecha']], filas)}
    <p class="ficha__nota">Tiendas y precios de demostración.</p>`;
}

// Tabla de especificaciones: etiqueta a la izquierda, valor a la derecha
const especificaciones = (filas) =>
  `<dl class="especificaciones">${filas
    .map((f) => `<div class="especificaciones__fila"><dt class="especificaciones__nombre">${esc(f.etiqueta)}</dt><dd class="especificaciones__valor">${esc(f.valor)}</dd></div>`)
    .join('')}</dl>`;

async function iniciar() {
  if (!id) return (location.href = '/componentes.html');
  try {
    const [d, incidentes, categorias] = await Promise.all([
      api(`/componentes/${id}`),
      api(`/componentes/${id}/incidentes`).catch(() => []),
      api('/categorias').catch(() => []),
    ]);
    await sesion;
    const p = d.producto;
    const abiertos = incidentes.filter((i) => !i.resuelto).length;
    document.title = `${p.nombreCompleto} · ArmadorPC`;
    $('#migas').innerHTML += ` / <a class="cabecera-pagina__miga" href="/componentes.html?categoria=${d.categoria.codigo}">${esc(d.categoria.plural)}</a> / ${esc(p.nombre)}`;
    $('#cabecera').innerHTML = cabecera(d, abiertos);

    const secciones = [
      ['precios', 'Precios', `<h2 class="ficha__encabezado">Precios en tiendas</h2>${tablaOfertas(d.ofertas)}`],
      ['especificaciones', 'Especificaciones', `<h2 class="ficha__encabezado">Especificaciones</h2>${especificaciones(d.ficha)}
        ${d.categoria.queMirar ? `<div class="aviso aviso--info ficha__consejo"><b>Qué mirar en ${esc(d.categoria.nombre.toLowerCase())}:</b> ${esc(d.categoria.queMirar)}</div>` : ''}`],
      ['comentarios', `Comentarios (${abiertos})`, `<h2 class="ficha__encabezado">Lo que pasó al usarlo con otras piezas</h2>${bloqueIncidentes(incidentes, p.id)}`],
      ...(d.similares.length ? [['similares', 'Similares', `<h2 class="ficha__encabezado">Alternativas parecidas</h2><div class="grilla grilla--4" id="similares">${d.similares.map((s) => tarjetaProducto(s)).join('')}</div>`]] : []),
    ];
    $('#nav-ficha').innerHTML = secciones.map(([ancla, texto]) => `<a class="ficha-nav__enlace" href="#${ancla}">${texto}</a>`).join('');
    $('#bloques').innerHTML = secciones.map(([ancla, , html]) => `<div class="ficha__bloque" id="${ancla}">${html}</div>`).join('');
    if ($('#similares')) activarTarjetas($('#similares'), d.similares);

    $('#agregar').addEventListener('click', () => {
      ponerEnPc(d.categoria.codigo, p.id);
      aviso(`${p.nombre} añadido a tu PC`);
      $('#agregar').innerHTML = `${icono('check')} En tu PC · <u>abrir configurador</u>`;
      $('#agregar').onclick = () => (location.href = '/configurador.html');
    });
    $('#reportar-incidente')?.addEventListener('click', () =>
      pedirIncidente({ id: p.id, nombre: p.nombreCompleto, categoria: d.categoria.codigo }, categorias, () => setTimeout(() => location.reload(), 600)),
    );
  } catch (e) {
    if (e.estado === 404) {
      $('#cabecera').innerHTML = '<div class="vacio ficha__no-existe">Este componente no existe o fue eliminado. <a href="/componentes.html">Volver a la biblioteca</a></div>';
    } else errorEn($('#cabecera'), e);
  }
}

iniciar();
