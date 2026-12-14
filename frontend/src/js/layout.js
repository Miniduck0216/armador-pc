// Encabezado, pie de página y buscador comunes a todas las páginas
import '../styles.scss';
import { api, enviar } from './api.js';
import { icono } from './iconos.js';
import { $, dinero, esc, imagen, retrasar } from './util.js';

const MENU = [
  { texto: 'Armar PC', clave: 'armar', url: '/configurador.html' },
  { texto: 'Componentes', clave: 'componentes', url: '/componentes.html' },
];

let usuarioActual = null;

function encabezado(activo) {
  const menu = MENU.map((m) => {
    const clase = `menu__enlace ${m.clave === activo ? 'menu__enlace--activo' : ''}`;
    if (m.url) return `<div class="menu__item"><a class="${clase}" href="${m.url}">${m.texto}</a></div>`;
    const opciones = m.enlaces
      .map(([u, t, d]) => `<a class="menu__opcion" href="${u}">${t}<small class="menu__detalle">${d}</small></a>`)
      .join('');
    return `<div class="menu__item">
        <button type="button" class="${clase}" aria-haspopup="true">${m.texto} ${icono('abajo', 14, 'menu__flecha')}</button>
        <div class="menu__submenu">${opciones}</div>
      </div>`;
  }).join('');
  return `
    <nav class="barra" aria-label="Principal">
      <div class="contenedor barra__contenido">
        <button class="barra__boton-menu" type="button" aria-label="Abrir menú">${icono('menu', 26)}</button>
        ${logo('logo--compacto')}
        <div class="menu" id="menu-principal">${menu}</div>
        <form class="buscador" role="search" action="/componentes.html">
          <input class="buscador__campo" name="buscar" type="search" placeholder="Buscar componentes…" autocomplete="off" aria-label="Buscar componentes">
          <div class="buscador__sugerencias" hidden></div>
        </form>
        <div class="sesion" id="sesion"></div>
      </div>
    </nav>`;
}

function logo(modificador = '') {
  return `<a class="logo ${modificador}" href="/"><img class="logo__imagen" src="/logo-icono.svg" alt="" width="38" height="38"><span class="logo__texto">Armador<b class="logo__marca">PC</b></span></a>`;
}

// Columnas del pie: [título, [[url, texto], ...]]
const COLUMNAS_PIE = [
  ['Armar', [['/configurador.html', 'Configurador'], ['/cuenta.html', 'Mis armados']]],
  ['Componentes', [['/componentes.html', 'Biblioteca'], ['/componentes.html?categoria=CPU', 'Procesadores'], ['/componentes.html?categoria=GPU', 'Tarjetas gráficas']]],
  ['Proyecto', [['/api/docs', 'Documentación de la API']]],
];

function pie() {
  const columnas = COLUMNAS_PIE.map(
    ([titulo, enlaces]) => `<div>
        <h4 class="pie__titulo">${titulo}</h4>
        ${enlaces.map(([u, t]) => `<a class="pie__enlace" href="${u}"${u.startsWith('/api') ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`).join('')}
      </div>`,
  ).join('');
  return `
    <div class="contenedor">
      <div class="pie__columnas">
        <div class="pie__marca">
          ${logo()}
          <p class="pie__lema">Arma tu PC con piezas compatibles y comentarios de otros usuarios.</p>
          <div class="pie__barrita"></div>
          <p class="pie__nota">Proyecto académico de Ingeniería Web · UDLA. Las tiendas y sus precios son de demostración.</p>
        </div>
        ${columnas}
      </div>
      <div class="pie__final">
        <span>© ${new Date().getFullYear()} ArmadorPC · Hecho con NestJS, SQLite y Vite</span>
        <span>Fotos de referencia: Wikimedia Commons (licencias CC, crédito en cada ficha)</span>
      </div>
    </div>`;
}

function pintarSesion(u) {
  const el = $('#sesion');
  el.classList.add('sesion--lista');
  if (!u) {
    el.innerHTML = `<a class="sesion__enlace" href="/ingresar.html">Ingresar</a><a class="boton boton--pequeno sesion__boton" href="/registro.html">Crear cuenta</a>`;
    return;
  }
  const inicial = esc(u.nombre?.[0]?.toUpperCase() ?? '?');
  el.innerHTML = `
    ${u.esAdmin ? `<a class="campana" href="/admin.html" title="Administración">${icono('admin', 19)}</a>` : ''}
    <div class="menu-usuario">
      <button type="button" class="menu-usuario__boton"><span class="avatar">${inicial}</span><span class="menu-usuario__nombre">${esc(u.nombre.split(' ')[0])}</span></button>
      <div class="menu-usuario__submenu">
        <a class="menu-usuario__opcion" href="/cuenta.html">Mis armados<small class="menu-usuario__detalle">${esc(u.correo)}</small></a>
        ${u.esAdmin ? '<a class="menu-usuario__opcion" href="/admin.html">Panel de administración</a>' : ''}
        <a class="menu-usuario__opcion" href="#" data-salir>Cerrar sesión</a>
      </div>
    </div>`;
  el.querySelector('[data-salir]').addEventListener('click', async (e) => {
    e.preventDefault();
    await enviar('/auth/salir');
    location.href = '/';
  });
}

function activarBuscador() {
  const form = $('.buscador');
  const entrada = form.querySelector('.buscador__campo');
  const caja = form.querySelector('.buscador__sugerencias');
  const buscar = retrasar(async () => {
    const q = entrada.value.trim();
    if (q.length < 2) return (caja.hidden = true);
    try {
      const r = await api(`/buscar?q=${encodeURIComponent(q)}`);
      caja.innerHTML = r.length
        ? r
            .slice(0, 6)
            .map(
              (p) => `<a class="buscador__sugerencia" href="/producto.html?id=${p.id}">${imagen(p.imagen, p.nombre, 'buscador__foto')}
                <span class="buscador__nombre">${esc(p.nombreCompleto)}<small class="buscador__categoria">${esc(p.categoria.nombre)}</small></span><b>${dinero(p.precio)}</b></a>`,
            )
            .join('') + `<a class="buscador__ver-todo" href="/componentes.html?buscar=${encodeURIComponent(q)}">Ver todos los resultados</a>`
        : `<div class="buscador__vacio">Sin resultados para “${esc(q)}”</div>`;
      caja.hidden = false;
    } catch {
      caja.hidden = true;
    }
  }, 220);
  entrada.addEventListener('input', buscar);
  entrada.addEventListener('focus', () => {
    if (entrada.value.trim().length >= 2) caja.hidden = false;
  });
  document.addEventListener('click', (e) => {
    if (!form.contains(e.target)) caja.hidden = true;
  });
}

/**
 * Pinta encabezado y pie. Devuelve una promesa con el usuario (o null).
 * @param {string} activo clave del menú resaltado
 */
export function montar(activo = '') {
  document.body.insertAdjacentHTML('afterbegin', `<header>${encabezado(activo)}</header>`);
  // La barra ya existe y los estilos ya cargaron (se importan arriba): el contenido
  // entra suave sin empujar nada (ver bloques/_pagina.scss)
  document.body.classList.replace('pagina--cargando', 'pagina--lista');
  const footer = document.createElement('footer');
  footer.className = `pie ${document.querySelector('.acceso') ? 'pie--pegado' : ''}`;
  footer.innerHTML = pie();
  document.body.append(footer);

  $('.barra__boton-menu').addEventListener('click', () => $('#menu-principal').classList.toggle('menu--abierto'));
  activarBuscador();

  return api('/auth/yo')
    .then(({ usuario }) => {
      usuarioActual = usuario;
      pintarSesion(usuario);
      return usuario;
    })
    .catch(() => {
      pintarSesion(null);
      return null;
    });
}

export const usuario = () => usuarioActual;
