// Utilidades compartidas por todas las páginas:
//   1. API: cliente de la API REST (api, enviar, actualizar, borrar…)
//   2. Formato y ventanas: dinero, fechas, avisos, modales, tablas
//   3. Iconos SVG
//   4. Estado en el navegador: "Mi PC" y el armado que se está editando

// ======================= 1. API =======================
// Cliente de la API REST (backend NestJS). Todas las rutas empiezan con /api.
// En desarrollo Vite las reenvía al puerto 3000; en producción las sirve el mismo backend.
export class ErrorApi extends Error {
  constructor(mensaje, estado) {
    super(mensaje);
    this.estado = estado;
  }
}

function textoError(datos, estado) {
  const m = datos?.mensaje ?? datos?.message;
  if (Array.isArray(m)) return m.join('. ');
  if (m) return m;
  if (estado === 0) return 'No hay conexión con el servidor. ¿Está corriendo el backend?';
  return `Error ${estado}`;
}

export async function api(ruta, { metodo = 'GET', cuerpo } = {}) {
  let respuesta;
  try {
    respuesta = await fetch(`/api${ruta}`, {
      method: metodo,
      credentials: 'same-origin',
      headers: cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {},
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
    });
  } catch {
    throw new ErrorApi(textoError(null, 0), 0);
  }
  if (respuesta.status === 204) return null;
  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok) throw new ErrorApi(textoError(datos, respuesta.status), respuesta.status);
  return datos;
}

export const obtener = (ruta) => api(ruta);
export const enviar = (ruta, cuerpo = {}) => api(ruta, { metodo: 'POST', cuerpo });
export const actualizar = (ruta, cuerpo = {}, metodo = 'PATCH') => api(ruta, { metodo, cuerpo });
export const borrar = (ruta) => api(ruta, { metodo: 'DELETE' });

// Lleva al inicio de sesión y vuelve a esta página después
export function irAIngresar() {
  const volver = encodeURIComponent(location.pathname + location.search);
  location.href = `/ingresar.html?volver=${volver}`;
}

// Ejecuta una acción que requiere sesión: si la API responde 401, manda a ingresar
export async function conSesion(accion) {
  try {
    return await accion();
  } catch (e) {
    if (e.estado === 401) irAIngresar();
    throw e;
  }
}

// Construye "?a=1&b=2" ignorando valores vacíos
export function consulta(parametros) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(parametros)) if (v !== undefined && v !== null && v !== '' && v !== false) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : '';
}

// ======================= 2. Formato y ventanas =======================
const FORMATO_DOLAR = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export const dinero = (n) => (n === null || n === undefined || Number.isNaN(Number(n)) ? '—' : FORMATO_DOLAR.format(Number(n)));
export const dineroCorto = (n) => (n === null || n === undefined ? '—' : `$${Math.round(Number(n)).toLocaleString('en-US')}`);

export function esc(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];
export const param = (nombre) => new URLSearchParams(location.search).get(nombre);

export function fecha(valor, conHora = false) {
  if (!valor) return '—';
  const d = new Date(valor);
  return d.toLocaleDateString('es-EC', { day: 'numeric', month: 'short', year: 'numeric', ...(conHora ? { hour: '2-digit', minute: '2-digit' } : {}) });
}

export function hace(valor) {
  if (!valor) return 'nunca';
  const s = (Date.now() - new Date(valor).getTime()) / 1000;
  if (s < 60) return 'hace un momento';
  if (s < 3600) return `hace ${Math.round(s / 60)} min`;
  if (s < 86400) return `hace ${Math.round(s / 3600)} h`;
  return `hace ${Math.round(s / 86400)} días`;
}

// Mensaje flotante breve (éxito o error)
export function aviso(texto, tipo = 'exito') {
  const el = document.createElement('div');
  const conBandeja = document.body.classList.contains('pagina--con-bandeja');
  el.className = `aviso-flotante ${tipo === 'error' ? 'aviso-flotante--error' : ''} ${conBandeja ? 'aviso-flotante--alto' : ''}`;
  el.setAttribute('role', 'status');
  el.textContent = texto;
  document.body.append(el);
  setTimeout(() => el.classList.add('aviso-flotante--saliendo'), 2800);
  setTimeout(() => el.remove(), 3200);
}

// Imagen con respaldo: si la foto no carga, se muestra un dibujo genérico
export function imagen(url, alt = '', clase = '') {
  const src = url || '/sin-imagen.svg';
  return `<img class="${clase}" src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='/sin-imagen.svg'">`;
}

// localStorage puede fallar (modo privado, almacenamiento bloqueado): nunca rompe la página
export function leerLocal(clave, porDefecto) {
  try {
    const v = localStorage.getItem(clave);
    return v === null ? porDefecto : JSON.parse(v);
  } catch {
    return porDefecto;
  }
}
export function guardarLocal(clave, valor) {
  try {
    localStorage.setItem(clave, JSON.stringify(valor));
  } catch {
    /* sin almacenamiento: se ignora */
  }
}

export function insigniaGama(gama) {
  if (!gama) return '';
  const color = { Básica: 'gris', Alta: 'verde', Entusiasta: 'amarilla' }[gama];
  return `<span class="insignia ${color ? `insignia--${color}` : ''}">${esc(gama)}</span>`;
}

export function cargando(el, filas = 3, alto = 120) {
  el.innerHTML = Array.from({ length: filas }, () => `<div class="esqueleto" style="height:${alto}px"></div>`).join('');
}

export function errorEn(el, e) {
  el.innerHTML = `<div class="aviso aviso--error">${esc(e?.message ?? e)}</div>`;
}

// Debounce para buscadores
export function retrasar(fn, ms = 250) {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
}

// Abre un panel modal; devuelve funciones para cerrarlo y su cuerpo
export function modal({ titulo, contenido = '', ancho = 760, alCerrar = null }) {
  const fondo = document.createElement('div');
  fondo.className = 'modal';
  // El ancho cambia en cada ventana, por eso va como estilo en línea
  fondo.innerHTML = `
    <div class="modal__ventana" role="dialog" aria-modal="true" aria-label="${esc(titulo)}" style="max-width:${ancho}px">
      <div class="modal__cabecera"><h3>${esc(titulo)}</h3><button class="icono-boton" data-cerrar aria-label="Cerrar">✕</button></div>
      <div class="modal__cuerpo">${contenido}</div>
    </div>`;
  // Al cerrar se espera la animación de salida antes de quitar la ventana
  const cerrar = () => {
    if (fondo.classList.contains('modal--cerrando')) return;
    fondo.classList.add('modal--cerrando');
    alCerrar?.();
    setTimeout(() => fondo.remove(), 180);
    document.removeEventListener('keydown', alTeclear);
    document.body.style.overflow = '';
  };
  const alTeclear = (e) => e.key === 'Escape' && cerrar();
  fondo.addEventListener('click', (e) => {
    if (e.target === fondo || e.target.closest('[data-cerrar]')) cerrar();
  });
  document.addEventListener('keydown', alTeclear);
  document.body.append(fondo);
  document.body.style.overflow = 'hidden';
  return { cerrar, cuerpo: fondo.querySelector('.modal__cuerpo'), raiz: fondo };
}

// Confirmación con el diseño de la página (reemplaza al confirm() del navegador).
// Devuelve una promesa: true si la persona acepta, false si cancela o cierra.
export function confirmar({ titulo = '¿Estás seguro?', mensaje = 'Esta acción no se puede deshacer.', boton = 'Eliminar', peligro = true } = {}) {
  return new Promise((resolver) => {
    let respuesta = false;
    const m = modal({
      titulo,
      ancho: 440,
      alCerrar: () => resolver(respuesta),
      contenido: `<div class="confirmar">
        <span class="confirmar__icono ${peligro ? 'confirmar__icono--peligro' : ''}">${peligro ? '!' : '?'}</span>
        <p class="confirmar__mensaje">${esc(mensaje)}</p>
        <div class="confirmar__botones">
          <button type="button" class="boton boton--secundario" data-respuesta="no">Cancelar</button>
          <button type="button" class="boton ${peligro ? 'boton--rojo' : 'boton--violeta'}" data-respuesta="si">${esc(boton)}</button>
        </div></div>`,
    });
    m.cuerpo.querySelector('[data-respuesta="si"]').focus();
    m.cuerpo.addEventListener('click', (e) => {
      const b = e.target.closest('[data-respuesta]');
      if (!b) return;
      respuesta = b.dataset.respuesta === 'si';
      m.cerrar();
    });
  });
}

// Muestra un texto para copiarlo a mano (si el navegador no deja usar el portapapeles)
export function mostrarTexto(titulo, texto) {
  const m = modal({
    titulo,
    ancho: 560,
    contenido: `<textarea class="confirmar__texto" readonly rows="${Math.min(12, texto.split('\n').length + 1)}">${esc(texto)}</textarea>
      <p class="confirmar__ayuda">Selecciona el texto y cópialo con Ctrl + C.</p>`,
  });
  m.cuerpo.querySelector('textarea').select();
}

export function copiar(texto) {
  return navigator.clipboard?.writeText(texto).then(
    () => aviso('Enlace copiado'),
    () => mostrarTexto('Copia este enlace', texto),
  );
}

// Arma una tabla con las clases BEM del bloque "tabla".
// Cada título o celda puede ser un texto o [texto, modificador], por ejemplo ['$20', 'derecha'].
// Si una fila es un objeto { celdas, modificador }, el modificador se aplica a la fila.
export function tabla(titulos, filas, { vacio = 'Sin datos.' } = {}) {
  if (!filas.length) return `<div class="vacio">${vacio}</div>`;
  const partes = (x) => (Array.isArray(x) ? x : [x, '']);
  const th = titulos
    .map((t) => {
      const [texto, mod] = partes(t);
      return `<th class="tabla__titulo ${mod ? `tabla__titulo--${mod}` : ''}">${texto}</th>`;
    })
    .join('');
  const tr = filas
    .map((f) => {
      const { celdas, modificador } = Array.isArray(f) ? { celdas: f } : f;
      const td = celdas
        .map((c) => {
          const [html, mod] = partes(c);
          return `<td class="tabla__celda ${mod ? mod.split(' ').map((m) => `tabla__celda--${m}`).join(' ') : ''}">${html}</td>`;
        })
        .join('');
      return `<tr class="tabla__fila ${modificador ? `tabla__fila--${modificador}` : ''}">${td}</tr>`;
    })
    .join('');
  return `<div class="tabla"><table class="tabla__tabla"><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table></div>`;
}

// Muestra un mensaje de error dentro de un formulario (en un <div class="aviso aviso--error" hidden>)
export function errorFormulario(el, mensaje) {
  el.textContent = mensaje;
  el.hidden = false;
}

// ======================= 3. Iconos =======================
// Iconos de línea en SVG (dibujados para el proyecto; heredan el color del texto)
const TRAZOS = {
  buscar: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  campana: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  mas: '<path d="M12 5v14M5 12h14"/>',
  menos: '<path d="M5 12h14"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  alerta: '<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17.5v.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.01"/>',
  flecha: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  flechaIzq: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  abajo: '<path d="m6 9 6 6 6-6"/>',
  externo: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  comparar: '<path d="M8 4v16M16 4v16"/><path d="m4 8 4-4 4 4M12 16l4 4 4-4"/>',
  pc: '<rect x="6" y="2" width="12" height="20" rx="2"/><circle cx="12" cy="16" r="2.5"/><path d="M9 6h6M9 9h6"/>',
  chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  rayo: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>',
  ventilador: '<circle cx="12" cy="12" r="2"/><path d="M12 10c-1-4 0-7 3-7s3 5-1 8M14 12c4-1 7 0 7 3s-5 3-8-1M12 14c1 4 0 7-3 7s-3-5 1-8M10 12c-4 1-7 0-7-3s5-3 8 1"/>',
  escudo: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3z"/><path d="m9 12 2 2 4-4"/>',
  libro: '<path d="M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z"/>',
  estrella: '<path d="m12 3 2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4l-5.5 2.9 1-6.2L3 9.7l6.2-.9L12 3z"/>',
  corazon: '<path d="M12 20s-7-4.4-9-9a4.9 4.9 0 0 1 9-3 4.9 4.9 0 0 1 9 3c-2 4.6-9 9-9 9z"/>',
  basura: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  guardar: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/>',
  compartir: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8.2 10.8 7.6-3.6M8.2 13.2l7.6 3.6"/>',
  etiqueta: '<path d="M3 12V3h9l9 9-9 9-9-9z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  tienda: '<path d="M4 9h16l-1-5H5L4 9zM5 9v11h14V9"/><path d="M10 20v-6h4v6"/>',
  grafica: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 6-7"/>',
  usuario: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
  salir: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
  herramienta: '<path d="M14.7 6.3a4 4 0 0 0 5 5L21 13l-8 8-2-2 1.3-1.3a4 4 0 0 0-5-5L3 9l3-3 2 2 1.3-1.3a4 4 0 0 0 5.4-.4z"/>',
  varita: '<path d="m4 20 11-11M15 4v2M19 8h2M18 5l1.5-1.5M13 3l.01.01M21 11l.01.01"/>',
  lista: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  copiar: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  bandera: '<path d="M5 21V4h11l-2 4 2 4H5"/>',
  admin: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3z"/><circle cx="12" cy="11" r="2.5"/><path d="M8.5 17c.7-1.6 2-2.5 3.5-2.5s2.8.9 3.5 2.5"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  actualizar: '<path d="M20 11a8 8 0 0 0-14.6-4.5M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5M20 20v-4h-4"/>',
};

export function icono(nombre, tamano = 18, extra = '') {
  return `<svg class="icono ${extra}" width="${tamano}" height="${tamano}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TRAZOS[nombre] ?? ''}</svg>`;
}

// ======================= 4. Estado en el navegador =======================
// Estado local del visitante: el PC que está armando.
// Se guarda en el navegador (no requiere cuenta). Guardar un armado en la cuenta usa la API.
const CLAVE_PC = 'armadorpc.miPc';

// ---- Mi PC: { CPU: 90, GPU: 31, ... } (una pieza por categoría) ----
export const leerPc = () => leerLocal(CLAVE_PC, {});
export const guardarPc = (pc) => {
  guardarLocal(CLAVE_PC, pc);
  window.dispatchEvent(new CustomEvent('mipc'));
};
export function ponerEnPc(categoria, id) {
  const pc = leerPc();
  pc[categoria] = Number(id);
  guardarPc(pc);
}
export function quitarDePc(categoria) {
  const pc = leerPc();
  delete pc[categoria];
  guardarPc(pc);
}
export const idsPc = (pc = leerPc()) => Object.values(pc).map(Number).filter(Boolean);

// Armado que el usuario está editando en el configurador (se guarda en el navegador).
// Mientras exista, el botón "Guardar" del configurador actualiza ese armado en lugar de crear uno nuevo.
const CLAVE_EDICION = 'armadorpc.editando';

export const armadoEnEdicion = () => leerLocal(CLAVE_EDICION, null);
export const empezarEdicion = (id, nombre) => guardarLocal(CLAVE_EDICION, { id, nombre });
export const terminarEdicion = () => guardarLocal(CLAVE_EDICION, null);
