// Panel de administración (solo rol administrador), todo en este archivo.
// Cada sección es un objeto con:
//   titulo, icono          → para el menú
//   html(contexto)         → devuelve el HTML de la sección
//   conectar(zona, ctx)    → (opcional) conecta sus botones y formularios
// Secciones: componentes (CRUD), reglas (lectura), incidentes y usuarios.
import { $, actualizar, api, aviso, borrar, confirmar, dinero, enviar, errorEn, errorFormulario, esc, fecha, hace, icono, modal, tabla } from '../js/util.js';
import { montar } from '../js/layout.js';

// ======================= Piezas comunes del panel =======================
// Campo con su etiqueta (bloque "formulario")
const campo = (etiqueta, control) =>
  `<label class="formulario__campo"><span class="formulario__etiqueta">${etiqueta}</span>${control}</label>`;

// Casilla con su texto
const casilla = (texto, atributos) => `<label class="formulario__casilla"><input type="checkbox" ${atributos}> ${texto}</label>`;

// Interruptor (switch) para activar o desactivar algo de una tabla
const interruptor = (atributos) =>
  `<label class="interruptor"><input class="interruptor__entrada" type="checkbox" ${atributos}><span class="interruptor__deslizador"></span></label>`;

// Opciones de un <select>: lista de [valor, texto] y el valor elegido
const opciones = (lista, elegido) =>
  lista.map(([valor, texto]) => `<option value="${valor}" ${String(valor) === String(elegido) ? 'selected' : ''}>${texto}</option>`).join('');

// Formulario dentro de una ventana. Si el servidor responde con error, el mensaje se
// muestra arriba del formulario y la ventana queda abierta para corregir.
function formularioModal({ titulo, ancho = 620, html, boton = 'Guardar', alEnviar }) {
  const m = modal({
    titulo,
    ancho,
    contenido: `<form class="formulario"><div class="aviso aviso--error" data-error hidden></div>${html}
      <button class="boton boton--violeta">${boton}</button></form>`,
  });
  const form = m.cuerpo.querySelector('form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await alEnviar(form);
      m.cerrar();
    } catch (er) {
      errorFormulario(form.querySelector('[data-error]'), er.message);
    }
  });
  return form;
}

// ======================= Sección Componentes =======================
// Sección "Componentes": CRUD de todas las categorías.
// La categoría es una llave foránea (desplegable) y, al cambiarla, el formulario muestra
// solo los datos técnicos que esa categoría usa en las reglas de compatibilidad.
let catalogo = null; // { categorias, campos, zocalos } (se pide una sola vez)
let lista = [];
let filtro = ''; // código de la categoría elegida en el filtro

const cargarCatalogo = async () => (catalogo ??= await api('/admin/catalogo/campos'));

// Campo técnico según su tipo: número, una opción (desplegable) o varias (casillas)
function campoTecnico(f, valor, zocalos) {
  const lista = f.tipo === 'zocalo' || f.tipo === 'zocalos' ? zocalos : f.opciones ?? [];
  if (f.tipo === 'numero') {
    return campo(esc(f.etiqueta), `<input type="number" data-tecnico="${f.campo}" min="${f.min}" max="${f.max}" step="1" required value="${valor ?? ''}">`);
  }
  if (f.tipo === 'opcion' || f.tipo === 'zocalo') {
    return campo(esc(f.etiqueta), `<select data-tecnico="${f.campo}" required><option value="">Elige…</option>${opciones(lista.map((o) => [esc(o), esc(o)]), valor)}</select>`);
  }
  const marcados = String(valor ?? '').split(',');
  const casillas = lista.map((o) => casilla(esc(o), `data-tecnico-multiple="${f.campo}" value="${esc(o)}" ${marcados.includes(o) ? 'checked' : ''}`)).join('');
  return `<div class="formulario__campo"><span class="formulario__etiqueta">${esc(f.etiqueta)}</span><div class="fila">${casillas}</div></div>`;
}

// Lee los datos técnicos del formulario: { zocalo: 'AM5', formatosSoportados: ['ATX', 'mATX'], … }
function leerTecnicos(form) {
  const tecnicos = {};
  form.querySelectorAll('[data-tecnico]').forEach((el) => (tecnicos[el.dataset.tecnico] = el.type === 'number' ? Number(el.value) : el.value));
  form.querySelectorAll('[data-tecnico-multiple]').forEach((el) => {
    tecnicos[el.dataset.tecnicoMultiple] ??= [];
    if (el.checked) tecnicos[el.dataset.tecnicoMultiple].push(el.value);
  });
  return tecnicos;
}

async function formularioComponente(c, recargar) {
  const { categorias, campos, zocalos } = await cargarCatalogo();
  const form = formularioModal({
    titulo: c ? `Editar ${c.marca} ${c.nombre}` : 'Nuevo componente',
    ancho: 640,
    boton: c ? 'Guardar cambios' : 'Crear componente',
    html: `
      ${campo('Categoría', `<select name="categoriaId" required><option value="">Elige una categoría…</option>
        ${categorias.map((k) => `<option value="${k.id}" data-codigo="${k.codigo}" ${c?.categoria.id === k.id ? 'selected' : ''}>${esc(k.nombre)}</option>`).join('')}</select>`)}
      <div class="formulario__dos">
        ${campo('Marca', `<input name="marca" required maxlength="40" value="${esc(c?.marca ?? '')}">`)}
        ${campo('Modelo', `<input name="nombre" required minlength="2" maxlength="80" value="${esc(c?.nombre ?? '')}">`)}
        ${campo('Precio de referencia ($)', `<input name="precio" type="number" step="0.01" min="0.01" max="100000" required value="${c?.precio ?? ''}">`)}
        ${campo('Consumo (W)', `<input name="consumoW" type="number" step="1" min="0" max="2000" required value="${c?.consumoW ?? 0}">`)}
        ${campo('Puntaje de rendimiento (0 a 100)', `<input name="puntajeRendimiento" type="number" step="1" min="0" max="100" required value="${c?.puntajeRendimiento ?? 0}">`)}
        ${campo('Texto para buscar en tiendas', `<input name="busqueda" maxlength="80" placeholder="Opcional" value="${esc(c?.busqueda ?? '')}">`)}
      </div>
      <fieldset class="formulario__grupo" id="campos-tecnicos"></fieldset>`,
    alEnviar: async (f) => {
      const cuerpo = {
        categoriaId: Number(f.categoriaId.value),
        marca: f.marca.value.trim(),
        nombre: f.nombre.value.trim(),
        precio: Number(f.precio.value),
        consumoW: Number(f.consumoW.value),
        puntajeRendimiento: Number(f.puntajeRendimiento.value),
        busqueda: f.busqueda.value.trim(),
        tecnicos: leerTecnicos(f),
      };
      if (c) await actualizar(`/admin/catalogo/${c.id}`, cuerpo, 'PUT');
      else await enviar('/admin/catalogo', cuerpo);
      aviso(c ? 'Componente actualizado' : 'Componente creado');
      recargar();
    },
  });

  // Al cambiar la categoría se dibujan sus campos técnicos
  const pintarTecnicos = () => {
    const codigo = form.categoriaId.selectedOptions[0]?.dataset.codigo;
    const lista = campos[codigo] ?? [];
    const valor = (f) => (c?.categoria.codigo === codigo ? c.tecnicos[f.campo] : null);
    form.querySelector('#campos-tecnicos').innerHTML = !codigo
      ? '<p class="formulario__ayuda">Elige la categoría para ver sus datos técnicos.</p>'
      : lista.length
        ? `<legend class="formulario__leyenda">Datos técnicos de compatibilidad</legend>${lista.map((f) => campoTecnico(f, valor(f), zocalos)).join('')}`
        : '<p class="formulario__ayuda">Esta categoría no usa datos técnicos en las reglas de compatibilidad.</p>';
  };
  form.categoriaId.addEventListener('change', pintarTecnicos);
  pintarTecnicos();
}

const componentes = {
  titulo: 'Componentes',
  icono: 'pc',

  async html() {
    const { categorias, campos } = await cargarCatalogo();
    lista = await api(`/admin/catalogo${filtro ? `?categoria=${filtro}` : ''}`);
    // Resumen de los datos técnicos en pastillas pequeñas
    const tecnicos = (c) =>
      (campos[c.categoria.codigo] ?? [])
        .map((f) => `<span class="datos-tecnicos__dato">${esc(f.etiqueta.split(' (')[0])}: <b class="datos-tecnicos__valor">${esc(String(c.tecnicos[f.campo] ?? '—'))}</b></span>`)
        .join('');
    const filas = lista.map((c) => [
      `<b>${esc(c.marca)} ${esc(c.nombre)}</b><small class="tabla__detalle">${c.consumoW} W · puntaje ${c.puntajeRendimiento}</small>`,
      esc(c.categoria.nombre),
      [dinero(c.precio), 'derecha'],
      `<div class="datos-tecnicos">${tecnicos(c) || '<span class="texto texto--tenue texto--pequeno">No aplica</span>'}</div>`,
      [`<button class="enlace" data-editar="${c.id}">Editar</button> · <button class="enlace enlace--peligro" data-borrar="${c.id}">Eliminar</button>`, 'derecha corta'],
    ]);
    return `
      <div class="fila fila--entre panel__bloque">
        <select class="formulario__corto" id="filtro-categoria">
          <option value="">Todas las categorías</option>${opciones(categorias.map((c) => [c.codigo, esc(c.nombre)]), filtro)}
        </select>
        <button class="boton boton--violeta" data-nuevo>${icono('mas', 16)} Nuevo componente</button>
      </div>
      <p class="texto texto--tenue texto--pequeno panel__bloque">${lista.length} componente(s).</p>
      ${tabla(['Componente', 'Categoría', ['Precio ref.', 'derecha'], 'Datos técnicos', ''], filas)}`;
  },

  conectar(zona, { recargar }) {
    zona.querySelector('#filtro-categoria').addEventListener('change', (e) => {
      filtro = e.target.value;
      recargar();
    });
    zona.addEventListener('click', async (e) => {
      if (e.target.closest('[data-nuevo]')) return formularioComponente(null, recargar);
      const editar = e.target.closest('[data-editar]');
      if (editar) return formularioComponente(lista.find((x) => x.id === Number(editar.dataset.editar)), recargar);
      const quitar = e.target.closest('[data-borrar]');
      if (!quitar || !(await confirmar({ titulo: '¿Eliminar este componente?', mensaje: 'También se borran sus precios y comentarios. No se puede deshacer.' }))) return;
      try {
        await borrar(`/admin/catalogo/${quitar.dataset.borrar}`);
        aviso('Componente eliminado');
        recargar();
      } catch (er) {
        aviso(er.message, 'error');
      }
    });
  },
};

// ======================= Sección Reglas =======================
// Sección "Reglas de compatibilidad": las reglas que usa el motor del configurador (solo lectura)
// Nombre legible de cada tipo de comparación
const TIPOS = { igual: 'Igual', contiene: 'Contiene', menor_igual: 'Menor o igual', suma_consumo: 'Suma de consumo' };

// Un lado de la comparación: "CPU.zocalo" (la regla de la fuente compara con el consumo total)
const lado = (categoria, atributo) =>
  `<code class="reglas__codigo">${categoria ? `${esc(categoria)}${atributo ? `.${esc(atributo)}` : ''}` : 'Consumo total'}</code>`;

const reglas = {
  titulo: 'Reglas de compatibilidad',
  icono: 'escudo',

  async html() {
    const lista = await api('/admin/reglas');
    const filas = lista.map((r) => [
      `<b>${esc(r.nombre)}</b><small class="tabla__detalle">${esc(r.mensajeError)}</small>`,
      `<div class="reglas__compara">${lado(r.categoriaOrigen, r.atributoOrigen)} ${icono('flecha', 14)} ${lado(r.categoriaDestino, r.atributoDestino)}</div>`,
      [`<span class="insignia insignia--gris">${esc(TIPOS[r.tipo] ?? r.tipo)}</span>`, 'corta'],
      [r.activa ? '<span class="insignia insignia--verde">Sí</span>' : '<span class="insignia insignia--gris">No</span>', 'corta'],
    ]);
    return `<p class="texto texto--tenue panel__bloque">Reglas que usa el motor de compatibilidad del configurador.</p>
      ${tabla(['Regla', 'Compara', ['Tipo', 'corta'], ['Activa', 'corta']], filas)}`;
  },
};

// ======================= Sección Incidentes =======================
// Sección "Incidentes": comentarios de usuarios sobre lo que pasó al usar una pieza con otra.
// El administrador marca como resueltos los que ya no aplican
// (un incidente resuelto deja de contar en las recomendaciones).
const incidentes = {
  titulo: 'Incidentes',
  icono: 'alerta',

  async html() {
    const lista = await api('/admin/incidentes');
    const filas = lista.map((i) => [
      `<a href="/producto.html?id=${i.componente.id}">${esc(i.componente.marca)} ${esc(i.componente.nombre)}</a><small class="tabla__detalle">${esc(i.componente.categoria)}</small>`,
      i.conComponente ? `<a href="/producto.html?id=${i.conComponente.id}">${esc(i.conComponente.marca)} ${esc(i.conComponente.nombre)}</a><small class="tabla__detalle">${esc(i.conComponente.categoria)}</small>` : '—',
      `<b>${esc(i.nombreTipo)}</b><small class="tabla__detalle">${esc(i.descripcion)}</small>`,
      i.recomendado ? esc(`${i.recomendado.marca} ${i.recomendado.nombre}`) : '—',
      `${esc(i.usuario)}<small class="tabla__detalle">${fecha(i.fecha)}</small>`,
      i.resuelto ? '<span class="insignia insignia--verde">Resuelto</span>' : '<span class="insignia insignia--amarilla">Abierto</span>',
      i.resuelto ? '' : `<button class="boton boton--pequeno boton--secundario" data-resolver="${i.id}">Marcar resuelto</button>`,
    ]);
    return `<p class="texto texto--tenue">Mientras un comentario esté abierto, a quien elija esa misma combinación se le avisa y se le recomienda otra pieza.</p>
      ${tabla(['Componente', 'Con', 'Qué pasó', 'Recomienda', 'Usuario', 'Estado', ''], filas, { vacio: 'Nadie ha comentado problemas.' })}`;
  },

  conectar(zona, { recargar }) {
    zona.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-resolver]');
      if (!b) return;
      await actualizar(`/admin/incidentes/${b.dataset.resolver}/resolver`);
      recargar();
    });
  },
};

// ======================= Sección Usuarios =======================
// Sección "Usuarios": cuentas, su rol (administrador o usuario) y si están activas
const ROLES = [['usuario', 'Usuario'], ['admin', 'Administrador']];

// Crear cuenta: la validación real (correo, contraseña segura, rol) la hace el servidor
function formularioUsuario(recargar) {
  formularioModal({
    titulo: 'Nuevo usuario',
    ancho: 520,
    boton: 'Crear cuenta',
    html: `
      ${campo('Nombre', '<input name="nombre" required minlength="2" maxlength="60">')}
      ${campo('Correo', '<input name="correo" type="email" required maxlength="120">')}
      ${campo('Contraseña (8 o más caracteres, con letras y números)', '<input name="contrasena" type="password" required minlength="8" maxlength="72" autocomplete="new-password">')}
      ${campo('Rol', `<select name="rol" required>${opciones(ROLES)}</select>`)}`,
    alEnviar: async (f) => {
      await enviar('/admin/usuarios', {
        nombre: f.nombre.value.trim(),
        correo: f.correo.value.trim(),
        contrasena: f.contrasena.value,
        rol: f.rol.value,
      });
      aviso('Cuenta creada');
      recargar();
    },
  });
}

const usuarios = {
  titulo: 'Usuarios',
  icono: 'usuario',

  async html() {
    const lista = await api('/admin/usuarios');
    const filas = lista.map((u) => [
      `<b>${esc(u.nombre)}</b>${u.esYo ? ' <span class="insignia">Tú</span>' : ''}<small class="tabla__detalle">${esc(u.correo)}</small>`,
      `<span class="texto texto--pequeno">${fecha(u.fechaRegistro)}</span>`,
      `<span class="texto texto--pequeno">${u.ultimoIngreso ? hace(u.ultimoIngreso) : 'nunca'}</span>`,
      // El rol se elige de un desplegable: nunca se escribe a mano
      `<select class="formulario__corto" data-rol="${u.id}" ${u.esYo ? 'disabled' : ''}>${opciones(ROLES, u.rol ?? 'usuario')}</select>`,
      interruptor(`data-activo="${u.id}" ${u.activo ? 'checked' : ''} ${u.esYo ? 'disabled' : ''}`),
    ]);
    return `
      <div class="panel__acciones"><button class="boton boton--violeta" data-nuevo>${icono('mas', 16)} Nuevo usuario</button></div>
      ${tabla(['Usuario', 'Registro', 'Último ingreso', 'Rol', 'Activo'], filas)}`;
  },

  conectar(zona, { recargar }) {
    zona.querySelector('[data-nuevo]').addEventListener('click', () => formularioUsuario(recargar));
    zona.addEventListener('change', async (e) => {
      const t = e.target;
      try {
        if (t.dataset.rol) {
          await actualizar(`/admin/usuarios/${t.dataset.rol}`, { rol: t.value });
          aviso('Rol actualizado');
        } else if (t.dataset.activo) {
          await actualizar(`/admin/usuarios/${t.dataset.activo}`, { activo: t.checked });
          aviso(t.checked ? 'Cuenta activada' : 'Cuenta desactivada');
        }
      } catch (er) {
        aviso(er.message, 'error');
      }
    });
  },
};

// ======================= Menú y navegación entre secciones =======================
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
