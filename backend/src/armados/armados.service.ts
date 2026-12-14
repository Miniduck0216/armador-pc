import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Armado } from './armado.entity';
import { Usuario } from '../usuarios/usuario.entity';
import { Componente } from '../componentes/componente.entity';
import { ConfiguradorService } from '../configurador/configurador.service';
import { IncidentesService } from '../incidentes/incidentes.service';

// Reglas para aceptar un reemplazo al publicar
const MARGEN_PRECIO = 0.3; // hasta 30 % más caro…
const MARGEN_MINIMO = 30; // …o $30 más, lo que sea mayor
const TOLERANCIA_RENDIMIENTO = 0.9; // puede rendir hasta 10 % menos
const MAXIMO_SUGERENCIAS = 3;

@Injectable()
export class ArmadosService {
  constructor(
    @InjectRepository(Armado) private readonly repo: Repository<Armado>,
    private readonly configurador: ConfiguradorService,
    private readonly incidentes: IncidentesService,
  ) {}

  // ---------- Guardar (publicar) y consultar armados ----------

  async crear(usuario: Usuario, nombre: string, ids: number[]) {
    if (!ids.length) throw new BadRequestException('Debes elegir al menos un componente');
    const piezas = await this.configurador.cargarPiezas(ids);
    const resumen = await this.configurador.resumen(ids);
    return this.repo.save(
      this.repo.create({
        nombre: nombre?.trim().slice(0, 60) || 'Mi armado',
        usuario,
        componentes: piezas,
        precioTotal: resumen.total,
        consumoTotal: resumen.consumo,
        puntajeTotal: resumen.rendimiento.puntaje,
        esCompatible: resumen.compatibilidad.esCompatible,
      }),
    );
  }

  // Solo el dueño (o un administrador) puede ver, cambiar o borrar un armado
  private async propio(id: number, usuario: Usuario) {
    const armado = await this.repo.findOne({ where: { id } });
    if (!armado) throw new NotFoundException('El armado no existe');
    if (armado.usuario?.id !== usuario.id && usuario.rol !== 'admin') {
      throw new ForbiddenException('Este armado pertenece a otro usuario');
    }
    return armado;
  }

  async detalle(id: number, usuario: Usuario) {
    const armado = await this.propio(id, usuario);
    const ids = armado.componentes.map((c) => c.id);
    // Se recalcula con los precios, reglas y comentarios de hoy
    const [resumen, recomendaciones] = await Promise.all([this.configurador.resumen(ids), this.recomendar(ids)]);
    return {
      armado: {
        id: armado.id,
        nombre: armado.nombre,
        fechaCreacion: armado.fechaCreacion,
        precioTotal: armado.precioTotal,
        dueno: armado.usuario?.nombre,
      },
      puedeEditar: armado.usuario?.id === usuario.id,
      diferencia: Math.round((resumen.total - armado.precioTotal) * 100) / 100,
      resumen,
      recomendaciones,
    };
  }

  async listarDe(usuarioId: number) {
    const armados = await this.repo.find({ where: { usuario: { id: usuarioId } }, order: { fechaCreacion: 'DESC' } });
    const lista = [];
    for (const a of armados) {
      const r = await this.configurador.resumen(a.componentes.map((c) => c.id));
      lista.push({
        id: a.id,
        nombre: a.nombre,
        fechaCreacion: a.fechaCreacion,
        esCompatible: r.compatibilidad.esCompatible,
        puntajeTotal: r.rendimiento.puntaje,
        precioTotal: a.precioTotal,
        precioHoy: r.total,
        diferencia: Math.round((r.total - a.precioTotal) * 100) / 100,
        piezas: a.componentes.length,
        combinaciones: r.combinaciones.length,
      });
    }
    return lista;
  }

  async actualizarPiezas(id: number, usuario: Usuario, ids: number[]) {
    const armado = await this.propio(id, usuario);
    if (armado.usuario?.id !== usuario.id) throw new ForbiddenException('Solo el dueño puede cambiar las piezas');
    if (!ids.length) throw new BadRequestException('Debes elegir al menos un componente');
    const resumen = await this.configurador.resumen(ids);
    armado.componentes = await this.configurador.cargarPiezas(ids);
    armado.precioTotal = resumen.total;
    armado.consumoTotal = resumen.consumo;
    armado.puntajeTotal = resumen.rendimiento.puntaje;
    armado.esCompatible = resumen.compatibilidad.esCompatible;
    await this.repo.save(armado);
    return { ok: true };
  }

  async eliminar(id: number, usuario: Usuario) {
    const armado = await this.propio(id, usuario);
    await this.repo.remove(armado);
  }

  // ---------- CONSULTA 3: comentarios al publicar un armado ----------
  // 1. Cruza la tabla incidentes con las piezas del armado: busca pares (A, B) que estén
  //    los dos en el armado y que otro usuario haya reportado como problemáticos.
  // 2. Para cada pieza reportada pide al configurador las opciones de su categoría
  //    (ya marcadas como compatibles o no, y con sus propios choques).
  // 3. Acepta un reemplazo si es compatible, no choca con el resto, tiene stock, cuesta
  //    parecido y tiene la misma potencia. Si no hay suficientes, completa con las compatibles
  //    más cercanas y avisa en qué se salen del rango.
  // 4. Primero van las que recomendaron los usuarios (votos de la columna recomendadoId).
  async recomendar(ids: number[]) {
    const piezas = await this.configurador.cargarPiezas(ids);
    const choques = await this.incidentes.choques(ids, ids);
    const reportadas = piezas.filter((p) => choques.has(p.id));
    if (!reportadas.length) return [];
    const votos = await this.incidentes.votos(reportadas.map((p) => p.id));

    const resultado = [];
    for (const pieza of reportadas) {
      const opciones = await this.configurador.opciones(pieza.categoria.codigo, ids);
      const actual = opciones.find((o) => o.id === pieza.id);
      const precioMaximo = Math.round((actual.precio + Math.max(actual.precio * MARGEN_PRECIO, MARGEN_MINIMO)) * 100) / 100;
      const votosPieza = votos.get(pieza.id) ?? new Map<number, number>();

      const cumplen = [];
      const cercanas = [];
      const descartadas = [];
      for (const o of opciones.filter((x) => x.id !== pieza.id)) {
        const conVotos = { ...this.resumenOpcion(o, actual.precio), votos: votosPieza.get(o.id) ?? 0 };
        const bloqueo = this.bloqueo(o);
        if (bloqueo) {
          if (votosPieza.has(o.id)) descartadas.push({ ...conVotos, motivo: bloqueo });
          continue;
        }
        const ajuste = this.ajuste(pieza, o, precioMaximo);
        (ajuste ? cercanas : cumplen).push({ ...conVotos, ajuste });
      }
      cumplen.sort((a, b) => b.votos - a.votos || Math.abs(a.diferencia) - Math.abs(b.diferencia) || b.puntaje - a.puntaje);
      const distancia = (x: any) =>
        pieza.categoria.codigo === 'FUENTE' ? Math.abs((x.potenciaW ?? 0) - (pieza.potenciaW ?? 0)) : Math.abs(x.puntaje - pieza.puntajeRendimiento);
      cercanas.sort((a, b) => b.votos - a.votos || distancia(a) - distancia(b) || Math.abs(a.diferencia) - Math.abs(b.diferencia));

      resultado.push({
        pieza: { id: pieza.id, nombre: pieza.nombre, marca: pieza.marca, categoria: pieza.categoria.nombre, precio: actual.precio, imagen: actual.imagen, puntaje: actual.puntaje, potenciaW: pieza.potenciaW },
        choques: choques.get(pieza.id),
        precioMaximo,
        alternativas: [...cumplen, ...cercanas].slice(0, MAXIMO_SUGERENCIAS),
        descartadas,
      });
    }
    return resultado;
  }

  // Impide usar la pieza: no encaja, choca con otra pieza del armado o está agotada
  private bloqueo(o: any): string | null {
    if (!o.compatible) return `No es compatible con tu armado: ${o.motivo}`;
    if (o.choques.length) return `También dio problemas con tu ${o.choques[0].conNombre}`;
    if (o.tieneOfertas && !o.enStock) return 'Está agotada en todas las tiendas';
    return null;
  }

  // La pieza sirve, pero se sale del rango de precio o de potencia: se avisa en qué
  private ajuste(actual: Componente, o: any, precioMaximo: number): string | null {
    if (o.precio > precioMaximo) return `Cuesta más que el máximo sugerido ($${precioMaximo.toFixed(2)})`;
    if (actual.categoria.codigo === 'FUENTE') {
      if ((o.potenciaW ?? 0) < (actual.potenciaW ?? 0)) return `Entrega menos vatios (${o.potenciaW} W frente a ${actual.potenciaW} W)`;
    } else if (o.puntaje < actual.puntajeRendimiento * TOLERANCIA_RENDIMIENTO) {
      return `Rinde menos (${o.puntaje}/100 frente a ${actual.puntajeRendimiento}/100)`;
    }
    return null;
  }

  private resumenOpcion(o: any, precioActual: number) {
    return {
      id: o.id,
      nombre: o.nombre,
      marca: o.marca,
      precio: o.precio,
      diferencia: Math.round((o.precio - precioActual) * 100) / 100,
      puntaje: o.puntaje,
      potenciaW: o.potenciaW,
      imagen: o.imagen,
    };
  }
}
