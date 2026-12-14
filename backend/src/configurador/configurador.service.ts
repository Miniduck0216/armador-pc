import { BadRequestException, Injectable } from '@nestjs/common';
import { Componente } from '../componentes/componente.entity';
import { ComponentesService } from '../componentes/componentes.service';
import { CategoriasService } from '../categorias/categorias.service';
import { PreciosService, ResumenPrecio } from '../precios/precios.service';
import { ReglasService } from '../reglas/reglas.service';
import { CompatibilidadService } from './compatibilidad.service';
import { RendimientoService, Uso } from './rendimiento.service';
import { destacados } from '../productos/productos.service';
import { Choque, IncidentesService } from '../incidentes/incidentes.service';

export interface PiezaResumen {
  id: number;
  nombre: string;
  marca: string;
  categoria: string;
  categoriaNombre: string;
  precio: number;
  precioReferencia: number;
  tienda: { id: number; nombre: string; color: string } | null;
  enStock: boolean;
  consumoW: number;
  puntaje: number;
  conflicto: boolean; // participa en una regla que no se cumple
  choques: Choque[]; // comentarios de usuarios: falló junto con otra pieza elegida
  imagen: string | null;
  tieneOfertas: boolean; // false = solo hay precio de referencia
}

@Injectable()
export class ConfiguradorService {
  constructor(
    private readonly componentes: ComponentesService,
    private readonly categorias: CategoriasService,
    private readonly precios: PreciosService,
    private readonly reglas: ReglasService,
    private readonly compatibilidad: CompatibilidadService,
    private readonly rendimiento: RendimientoService,
    private readonly incidentes: IncidentesService,
  ) {}

  // Convierte "1,2,3" o [1,2,3] en una lista de ids válida
  static ids(valor: string | number[] | undefined): number[] {
    const lista = Array.isArray(valor) ? valor : String(valor ?? '').split(',');
    return [...new Set(lista.map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 20);
  }

  // estricto (al guardar un armado): dos piezas de la misma categoría es un error.
  // Al consultar se tolera y se queda la última de cada categoría, para que un
  // navegador con datos viejos no deje el configurador vacío.
  async cargarPiezas(ids: number[], estricto = true): Promise<Componente[]> {
    if (!ids.length) return [];
    const piezas = await this.componentes.buscarPorIds(ids);
    const porCategoria = new Map<string, Componente>();
    for (const id of ids) {
      const p = piezas.find((x) => x.id === id);
      if (!p) continue;
      if (porCategoria.has(p.categoria.codigo) && estricto) {
        throw new BadRequestException('Solo puedes elegir una pieza por categoría');
      }
      porCategoria.set(p.categoria.codigo, p);
    }
    return [...porCategoria.values()].sort((a, b) => a.categoria.orden - b.categoria.orden);
  }

  // Todo lo que el configurador necesita saber de una selección de piezas
  async resumen(ids: number[], uso: Uso = 'juegos') {
    const piezas = await this.cargarPiezas(ids, false);
    const elegidos = piezas.map((p) => p.id);
    const [precios, categorias, compat, choques] = await Promise.all([
      this.precios.mejoresPrecios(elegidos),
      this.categorias.listar(),
      this.compatibilidad.verificar(piezas), // CONSULTA 1: reglas_compatibilidad contra las piezas
      this.incidentes.choques(elegidos, elegidos), // comentarios entre piezas de este mismo armado
    ]);

    const conConflicto = new Set(
      compat.resultados.filter((r) => !r.cumple && !r.omitida).flatMap((r) => r.categorias),
    );

    const lista: PiezaResumen[] = piezas.map((p) => ({
      ...this.pieza(p, precios.get(p.id), conConflicto.has(p.categoria.codigo)),
      choques: choques.get(p.id) ?? [],
    }));
    const total = this.redondear(lista.reduce((t, p) => t + p.precio, 0));
    const totalReferencia = this.redondear(lista.reduce((t, p) => t + p.precioReferencia, 0));

    // Agrupa por la tienda que ofrece el mejor precio de cada pieza
    const porTienda = new Map<number, { tienda: string; color: string; piezas: string[]; subtotal: number }>();
    for (const p of lista.filter((x) => x.tienda)) {
      const g = porTienda.get(p.tienda.id) ?? { tienda: p.tienda.nombre, color: p.tienda.color, piezas: [], subtotal: 0 };
      g.piezas.push(p.nombre);
      g.subtotal = this.redondear(g.subtotal + p.precio);
      porTienda.set(p.tienda.id, g);
    }

    const elegidas = new Set(piezas.map((p) => p.categoria.codigo));
    const advertencias: string[] = [];
    const faltantes = categorias.filter((c) => c.obligatoria && !elegidas.has(c.codigo));
    if (faltantes.length) advertencias.push(`Falta elegir: ${faltantes.map((c) => c.nombre.toLowerCase()).join(', ')}`);
    const cpu = piezas.find((p) => p.categoria.codigo === 'CPU');
    if (cpu && !elegidas.has('GPU') && cpu.atributos?.['Gráficos integrados'] === 'No') {
      advertencias.push(`El ${cpu.nombre} no tiene gráficos integrados: necesitas una tarjeta gráfica para tener imagen`);
    }
    if (cpu && !elegidas.has('REFRIG') && cpu.consumoW > 65) {
      advertencias.push(`El ${cpu.nombre} no incluye disipador: agrega una refrigeración`);
    }
    lista.filter((p) => !p.enStock).forEach((p) => advertencias.push(`${p.nombre} está agotado en todas las tiendas`));

    // Combinaciones que otros usuarios reportaron (cada par se avisa una sola vez)
    const vistos = new Set<string>();
    const combinaciones = lista.flatMap((p) =>
      p.choques
        .filter((c) => !vistos.has([p.id, c.conId].sort().join('-')) && vistos.add([p.id, c.conId].sort().join('-')))
        .map((c) => ({ pieza: p.nombre, con: c.conNombre, tipo: c.tipo, descripcion: c.descripcion, usuario: c.usuario })),
    );

    return {
      piezas: lista,
      ids: piezas.map((p) => p.id),
      total,
      totalReferencia,
      ahorro: this.redondear(Math.max(0, totalReferencia - total)),
      consumo: piezas.filter((p) => p.categoria.codigo !== 'FUENTE').reduce((t, p) => t + (p.consumoW || 0), 0),
      completo: faltantes.length === 0,
      compatibilidad: compat,
      rendimiento: this.rendimiento.calcular(piezas, uso),
      porTienda: [...porTienda.values()].sort((a, b) => b.subtotal - a.subtotal),
      advertencias,
      combinaciones,
    };
  }

  // Piezas de una categoría ordenadas para recomendar (CONSULTA 2). Cruza tres fuentes:
  //  - reglas_compatibilidad: ¿encaja con lo ya elegido?
  //  - incidentes: ¿otros usuarios reportaron problemas con alguna de mis piezas?
  //  - ofertas: mejor precio, para medir el rendimiento por dólar
  async opciones(codigo: string, ids: number[], buscar = '', orden = 'recomendado') {
    const [candidatos, seleccion, reglas] = await Promise.all([
      this.componentes.listar(codigo),
      this.cargarPiezas(ids, false),
      this.reglas.listarActivas(),
    ]);
    const otras = seleccion.filter((s) => s.categoria.codigo !== codigo).map((s) => s.id);
    const idsCandidatos = candidatos.map((c) => c.id);
    const [precios, choques, reportes] = await Promise.all([
      this.precios.mejoresPrecios(idsCandidatos),
      this.incidentes.choques(idsCandidatos, otras),
      this.incidentes.reportesAbiertos(idsCandidatos),
    ]);
    const texto = buscar.trim().toLowerCase();
    const elegido = seleccion.find((s) => s.categoria.codigo === codigo)?.id ?? null;

    const resultado = [];
    for (const c of candidatos) {
      if (texto && !`${c.marca} ${c.nombre}`.toLowerCase().includes(texto)) continue;
      const motivo = await this.compatibilidad.conflicto(c, seleccion, reglas);
      const precio = precios.get(c.id);
      const pieza = this.pieza(c, precio, false);
      resultado.push({
        ...pieza,
        potenciaW: c.potenciaW, // solo lo usan las fuentes
        destacados: destacados(c),
        ofertas: precio?.ofertas ?? 0,
        compatible: !motivo,
        motivo,
        choques: choques.get(c.id) ?? [],
        reportes: reportes.get(c.id) ?? 0,
        // Rendimiento por cada $100 (si la categoría no tiene puntaje, gana la más barata)
        valor: pieza.puntaje ? Math.round((pieza.puntaje / pieza.precio) * 1000) / 10 : 0,
        elegido: c.id === elegido,
        recomendada: false,
      });
    }

    // Recomendado: compatibles primero, luego sin choques con mis piezas, luego mejor valor y menos reportes
    const recomendado = (a: any, b: any) =>
      Number(b.compatible) - Number(a.compatible) ||
      a.choques.length - b.choques.length ||
      Number(b.enStock || !b.tieneOfertas) - Number(a.enStock || !a.tieneOfertas) ||
      b.valor - a.valor ||
      a.reportes - b.reportes ||
      a.precio - b.precio;
    const ordenes: Record<string, (a: any, b: any) => number> = {
      recomendado,
      precio: (a, b) => Number(b.compatible) - Number(a.compatible) || a.precio - b.precio,
      precio_desc: (a, b) => Number(b.compatible) - Number(a.compatible) || b.precio - a.precio,
      rendimiento: (a, b) => Number(b.compatible) - Number(a.compatible) || b.puntaje - a.puntaje || a.precio - b.precio,
      nombre: (a, b) => a.nombre.localeCompare(b.nombre),
    };
    // La mejor según el criterio recomendado se marca con la etiqueta "Recomendada"
    const mejor = [...resultado].sort(recomendado)[0];
    if (mejor?.compatible && !mejor.choques.length) mejor.recomendada = true;
    return resultado.sort(ordenes[orden] ?? recomendado);
  }

  // Mejor pieza para cada categoría que falta, según lo que ya está elegido
  async recomendaciones(ids: number[]) {
    const [categorias, seleccion] = await Promise.all([this.categorias.listar(), this.cargarPiezas(ids, false)]);
    const elegidas = new Set(seleccion.map((p) => p.categoria.codigo));
    const faltan = categorias.filter((c) => c.grupo !== 'periferico' && !elegidas.has(c.codigo));
    const resultado = [];
    for (const c of faltan) {
      const mejor = (await this.opciones(c.codigo, ids)).find((o) => o.recomendada);
      if (!mejor) continue;
      const razones = [
        ids.length ? 'Encaja con tus piezas y nadie reportó problemas con ellas' : null,
        mejor.puntaje ? `mejor rendimiento por dólar (${mejor.puntaje}/100)` : 'la más barata que encaja',
      ].filter(Boolean);
      resultado.push({ categoria: c.codigo, categoriaNombre: c.nombre, pieza: mejor, razon: razones.join(' · ') });
    }
    return resultado;
  }

  private pieza(p: Componente, precio: ResumenPrecio | undefined, conflicto: boolean): PiezaResumen {
    return {
      id: p.id,
      nombre: `${p.marca} ${p.nombre}`,
      marca: p.marca,
      categoria: p.categoria.codigo,
      categoriaNombre: p.categoria.nombre,
      precio: precio?.mejor ?? p.precio,
      precioReferencia: p.precio,
      tienda: precio?.tienda ?? null,
      enStock: precio ? precio.hayStock : false,
      consumoW: p.consumoW,
      puntaje: p.puntajeRendimiento,
      conflicto,
      choques: [],
      imagen: p.imagenUrl || null,
      tieneOfertas: !!precio && precio.ofertas > 0,
    };
  }

  private redondear(n: number) {
    return Math.round(n * 100) / 100;
  }
}

