import { aviso, dinero, esc, icono, imagen, insigniaGama, leerPc, ponerEnPc } from './util.js';

// Tarjetas reutilizables (productos y piezas)
export function tarjetaProducto(p, { acciones = true } = {}) {
  // El color de la tienda viene de la base de datos, por eso va en línea
  const tienda = `<b style="color:${esc(p.tienda?.color ?? 'inherit')}">${esc(p.tienda?.nombre ?? '—')}</b>`;
  const precio = p.tieneOfertas
    ? `<div class="tarjeta-producto__precio">${dinero(p.precio)}</div>
       <div class="tarjeta-producto__tienda">${p.hayStock ? '' : '<span class="insignia insignia--roja">Sin stock</span> '}en ${tienda}${p.ofertas > 1 ? ` · ${p.ofertas} tiendas` : ''}</div>`
    : `<div class="tarjeta-producto__precio tarjeta-producto__precio--referencia">${dinero(p.precioReferencia)}</div>
       <div class="tarjeta-producto__tienda">Sin ofertas · precio de referencia</div>`;
  const botones = acciones
    ? `<div class="tarjeta-producto__acciones">
        ${p.categoria?.codigo ? `<button class="icono-boton icono-boton--amarillo" data-agregar="${p.categoria.codigo}" title="Añadir a mi PC">${icono('mas')}</button>` : ''}
      </div>`
    : '';
  return `
    <article class="tarjeta-producto" data-id="${p.id}">
      <a class="tarjeta-producto__foto" href="/producto.html?id=${p.id}">
        ${imagen(p.imagen, p.nombreCompleto, 'tarjeta-producto__imagen')}
        <span class="tarjeta-producto__insignias">${insigniaGama(p.gama)}</span>
      </a>
      <div class="tarjeta-producto__cuerpo">
        <span class="tarjeta-producto__categoria">${esc(p.categoria?.nombre ?? '')} · ${esc(p.marca)}</span>
        <h3 class="tarjeta-producto__nombre"><a class="tarjeta-producto__enlace" href="/producto.html?id=${p.id}">${esc(p.nombre)}</a></h3>
        ${p.destacados?.length ? chips(p.destacados.slice(0, 3)) : ''}
        <div class="tarjeta-producto__pie">
          <div>${precio}</div>
          ${botones}
        </div>
      </div>
    </article>`;
}

// Lista de etiquetas pequeñas
export const chips = (lista) => `<div class="chips">${lista.map((x) => `<span class="chips__chip">${esc(x)}</span>`).join('')}</div>`;

// Conecta el botón «Añadir a mi PC» de una lista de tarjetas
// (se puede llamar varias veces sobre el mismo contenedor: solo se registra un manejador)
export function activarTarjetas(contenedor, productos) {
  contenedor._productos = new Map(productos.map((p) => [p.id, p]));
  if (contenedor._tarjetasActivas) return;
  contenedor._tarjetasActivas = true;
  contenedor.addEventListener('click', (e) => {
    const porId = contenedor._productos;
    const tarjeta = e.target.closest('.tarjeta-producto');
    if (!tarjeta) return;
    const p = porId.get(Number(tarjeta.dataset.id));
    if (!p) return;
    const agregar = e.target.closest('[data-agregar]');
    if (agregar) {
      const antes = leerPc()[agregar.dataset.agregar];
      ponerEnPc(agregar.dataset.agregar, p.id);
      aviso(antes ? `${p.nombre} reemplaza tu ${p.categoria.nombre.toLowerCase()}` : `${p.nombre} añadido a tu PC`);
    }
  });
}

// Mosaico de una categoría. "modificador" agrega clases (por ejemplo 'mosaico--activo')
// y "atributos" agrega atributos extra (por ejemplo data-cat="CPU").
export function mosaicoCategoria(c, { href = `/componentes.html?categoria=${c.codigo}`, modificador = '', atributos = '' } = {}) {
  return `
    <a class="mosaico ${modificador}" href="${href}" ${atributos}>
      ${imagen(c.imagenUrl, c.plural, 'mosaico__imagen')}
      <span class="mosaico__velo"></span>
      <span class="mosaico__texto"><b class="mosaico__titulo">${esc(c.plural)}</b><small class="mosaico__detalle">${c.referencias ?? ''} modelos${c.precioDesde ? ` · desde ${dinero(c.precioDesde)}` : ''}</small></span>
    </a>`;
}

// Fila de una pieza: foto, categoría, nombre, detalle y precio (listas de piezas y calculadoras)
export function filaPieza({ id, foto, nombre, etiqueta = '', detalle = '', precio }) {
  return `<a class="pieza-fila" href="/producto.html?id=${id}">
      ${imagen(foto, nombre, 'pieza-fila__foto')}
      <span class="pieza-fila__texto"><small class="pieza-fila__categoria">${esc(etiqueta)}</small><b>${esc(nombre)}</b>
        ${detalle ? `<em class="pieza-fila__detalle">${detalle}</em>` : ''}</span>
      <strong class="pieza-fila__precio">${dinero(precio)}</strong>
    </a>`;
}

// Lista de piezas de un armado o de una configuración
export function listaPiezas(piezas) {
  return `<div class="pila pila--chica">${piezas
    .map((p) => {
      const tienda = p.tienda && p.tieneOfertas !== false
        ? `en <i class="pieza-fila__tienda" style="color:${esc(p.tienda.color)}">${esc(p.tienda.nombre)}</i>${p.enStock ? '' : ' · sin stock'}`
        : 'Precio de referencia';
      return filaPieza({ id: p.id, foto: p.imagen, nombre: p.nombre, etiqueta: p.categoriaNombre, detalle: tienda, precio: p.precio });
    })
    .join('')}</div>`;
}

// Vista de la compatibilidad (la usan el configurador, el armado, el compartido y herramientas)
const ICONOS = { mal: 'alerta', ok: 'escudo', pendiente: 'info' };

// Franja de color con el estado general: ok (verde), mal (rojo) o pendiente (gris)
export function estadoCompatibilidad(estado, texto) {
  return `<div class="compatibilidad__estado compatibilidad__estado--${estado}">${icono(ICONOS[estado], 20)} ${texto}</div>`;
}

// Lista de reglas: ✓ cumple, ✕ no cumple, – todavía no se puede revisar
export function listaReglas(resultados) {
  return `<ul class="compatibilidad__reglas">${resultados
    .map((x) => {
      const tipo = x.omitida ? 'omitida' : x.cumple ? 'ok' : 'mal';
      const ico = { omitida: 'menos', ok: 'check', mal: 'x' }[tipo];
      return `<li class="compatibilidad__regla"><span class="compatibilidad__icono compatibilidad__icono--${tipo}">${icono(ico, 17)}</span>
        <span>${esc(x.regla)}<small class="compatibilidad__detalle">${esc(x.detalle)}</small></span></li>`;
    })
    .join('')}</ul>`;
}
