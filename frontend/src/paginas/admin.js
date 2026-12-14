// Panel de administración (solo rol administrador): menú lateral y navegación entre secciones.
// Cada sección vive en su propio archivo (carpeta admin/) y exporta:
//   titulo, icono          → para el menú
//   html(contexto)         → devuelve el HTML de la sección
//   conectar(zona, ctx)    → (opcional) conecta sus botones y formularios
import { montar } from '../js/layout.js';
import { icono } from '../js/iconos.js';
import { $, errorEn } from '../js/util.js';
import componentes from './admin/componentes.js';
import reglas from './admin/reglas.js';
import incidentes from './admin/incidentes.js';
import usuarios from './admin/usuarios.js';

const SECCIONES = { componentes, reglas, incidentes, usuarios };

let usuario = null;
let actual = null;

async function mostrar(clave) {
  actual = SECCIONES[clave] ? clave : 'componentes';
  const seccion = SECCIONES[actual];
  document.querySelectorAll('#menu [data-ir]').forEach((b) => b.classList.toggle('panel__opcion--activa', b.dataset.ir === actual));
  history.replaceState(null, '', `#${actual}`);

  const contexto = { usuario, recargar: () => mostrar(actual) };
  try {
    const html = await seccion.html(contexto);
    // Cada vez se crea un contenedor nuevo: así entra con animación y sus eventos no se repiten
    $('#contenido').innerHTML = `<div class="panel__seccion"><h2 class="panel__titulo">${seccion.titulo}</h2>${html}</div>`;
    seccion.conectar?.($('#contenido .panel__seccion'), contexto);
  } catch (e) {
    errorEn($('#contenido'), e);
  }
}

document.addEventListener('click', (e) => {
  const ir = e.target.closest('[data-ir]');
  if (ir) mostrar(ir.dataset.ir);
});
window.addEventListener('hashchange', () => usuario && location.hash.slice(1) !== actual && mostrar(location.hash.slice(1)));

// El servidor vuelve a comprobar el rol en cada petición (la seguridad real está en el backend)
montar('').then((u) => {
  if (!u) return (location.href = `/ingresar.html?volver=${encodeURIComponent('/admin.html')}`);
  if (!u.esAdmin) {
    $('#contenido').innerHTML = '<div class="aviso aviso--error">Solo un administrador puede entrar al panel.</div>';
    return;
  }
  usuario = u;
  $('#menu').innerHTML = Object.entries(SECCIONES)
    .map(([clave, s]) => `<button class="panel__opcion" data-ir="${clave}">${icono(s.icono, 17)} ${s.titulo}</button>`)
    .join('');
  mostrar(location.hash.slice(1));
});
