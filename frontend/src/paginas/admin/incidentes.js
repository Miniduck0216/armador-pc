// Sección "Incidentes": problemas que reportan los usuarios de cada componente.
// El técnico los revisa y marca como resueltos los que ya no aplican
// (un incidente resuelto deja de contar al recomendar cambios).
import { actualizar, api } from '../../js/api.js';
import { esc, fecha, tabla } from '../../js/util.js';

export default {
  titulo: 'Incidentes',
  icono: 'alerta',
  permiso: 'reportes.gestionar',

  async html() {
    const lista = await api('/admin/incidentes');
    const filas = lista.map((i) => [
      `<a href="/producto.html?id=${i.componente.id}">${esc(i.componente.marca)} ${esc(i.componente.nombre)}</a><small class="tabla__detalle">${esc(i.componente.categoria)}</small>`,
      `<b>${esc(i.nombreTipo)}</b><small class="tabla__detalle">${esc(i.descripcion)}</small>`,
      i.recomendado ? esc(`${i.recomendado.marca} ${i.recomendado.nombre}`) : '—',
      `${esc(i.usuario)}<small class="tabla__detalle">${fecha(i.fecha)}</small>`,
      i.resuelto ? '<span class="insignia insignia--verde">Resuelto</span>' : '<span class="insignia insignia--amarilla">Abierto</span>',
      i.resuelto ? '' : `<button class="boton boton--pequeno boton--secundario" data-resolver="${i.id}">Marcar resuelto</button>`,
    ]);
    return `<p class="texto texto--tenue">Mientras un incidente esté abierto, a quien publique un armado con esa pieza se le recomienda cambiarla.</p>
      ${tabla(['Componente', 'Qué pasó', 'Recomienda', 'Usuario', 'Estado', ''], filas, { vacio: 'Nadie ha reportado incidentes.' })}`;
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
