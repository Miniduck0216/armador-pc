import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Incidente, TIPOS_INCIDENTE } from './incidente.entity';
import { IncidenteDto } from './dto/incidente.dto';
import { Componente } from '../componentes/componente.entity';
import { ComponentesService } from '../componentes/componentes.service';
import { Usuario } from '../usuarios/usuario.entity';
import { ConfiguradorService } from '../configurador/configurador.service';

// Reglas para aceptar un reemplazo (se explican en recomendar)
const MARGEN_PRECIO = 0.3; // hasta 30 % más caro…
const MARGEN_MINIMO = 30; // …o $30 más, lo que sea mayor
const TOLERANCIA_RENDIMIENTO = 0.9; // puede rendir hasta 10 % menos
const MAXIMO_SUGERENCIAS = 3;

// ---------- Consultas SQL a la tabla incidentes ----------
// (son las mismas que se pueden probar en DB Browser for SQLite)

// Cuántos reportes abiertos tiene cada componente
const SQL_REPORTES = `
  SELECT componenteId, COUNT(*) AS reportes
  FROM incidentes
  WHERE resuelto = 0
  GROUP BY componenteId`;

// Qué reemplazos recomiendan los usuarios para ciertas piezas, y cuántos votos tiene cada uno
const sqlVotos = (cantidad: number) => `
  SELECT componenteId, recomendadoId, COUNT(*) AS votos
  FROM incidentes
  WHERE resuelto = 0 AND recomendadoId IS NOT NULL
    AND componenteId IN (${Array(cantidad).fill('?').join(', ')})
  GROUP BY componenteId, recomendadoId
  ORDER BY votos DESC`;

@Injectable()
export class IncidentesService {
  constructor(
    @InjectRepository(Incidente) private readonly repo: Repository<Incidente>,
    private readonly componentes: ComponentesService,
    private readonly configurador: ConfiguradorService,
  ) {}

  // ---------- Lo que reportan los usuarios ----------

  async deComponente(componenteId: number) {
    const lista = await this.repo.find({ where: { componente: { id: componenteId } }, order: { resuelto: 'ASC', fecha: 'DESC' } });
    return lista.map((i) => this.vista(i));
  }

  // Crea el reporte del usuario o actualiza el que ya tenía para ese componente
  async reportar(componenteId: number, usuario: Usuario, dto: IncidenteDto) {
    const componente = await this.componentes.obtener(componenteId);
    let recomendado: Componente | null = null;
    if (dto.recomendadoId) {
      if (dto.recomendadoId === componenteId) throw new BadRequestException('Recomienda una pieza distinta a la que falló');
      recomendado = await this.componentes.obtener(dto.recomendadoId);
      if (recomendado.categoria.codigo !== componente.categoria.codigo) {
        throw new BadRequestException(`La pieza recomendada debe ser de la misma categoría (${componente.categoria.nombre})`);
      }
    }
    const existente = await this.repo.findOne({ where: { usuario: { id: usuario.id }, componente: { id: componenteId } } });
    const incidente = existente ?? this.repo.create({ usuario, componente });
    Object.assign(incidente, { tipo: dto.tipo, descripcion: dto.descripcion, recomendado, resuelto: false });
    await this.repo.save(incidente);
    return { ok: true, mensaje: existente ? 'Actualizamos tu reporte. ¡Gracias!' : 'Gracias, tu reporte ayudará a otros a elegir mejor.' };
  }

  // ---------- Panel del técnico ----------

  async listar() {
    return (await this.repo.find({ order: { resuelto: 'ASC', fecha: 'DESC' } })).map((i) => this.vista(i));
  }

  async resolver(id: number) {
    const incidente = await this.repo.findOneBy({ id });
    if (!incidente) throw new NotFoundException('El incidente no existe');
    incidente.resuelto = true;
    await this.repo.save(incidente);
  }

  // ---------- CORE: recomendación al publicar un armado ----------
  // 1. Consulta la tabla incidentes: qué piezas del armado tienen reportes abiertos
  //    y por cuáles las recomiendan cambiar los usuarios (votos).
  // 2. Para cada pieza reportada pide al configurador las opciones de su categoría;
  //    el configurador ya marca cuáles son compatibles con el resto del armado.
  // 3. Acepta un reemplazo solo si: es compatible, tiene stock, no tiene reportes,
  //    cuesta parecido y tiene la misma potencia.
  // 4. Ordena: primero las que más usuarios recomiendan, luego la de precio más parecido.
  //    Las recomendadas por usuarios que no pasan el filtro se muestran con el motivo.
  async recomendar(ids: number[]) {
    const piezas = await this.configurador.cargarPiezas(ids);
    const reportes = new Map<number, number>(
      (await this.repo.query(SQL_REPORTES)).map((f: any) => [f.componenteId, f.reportes]),
    );
    const reportadas = piezas.filter((p) => reportes.has(p.id));
    if (!reportadas.length) return [];

    const filasVotos: { componenteId: number; recomendadoId: number; votos: number }[] = await this.repo.query(
      sqlVotos(reportadas.length),
      reportadas.map((p) => p.id),
    );
    const incidentes = await this.repo.find({ where: reportadas.map((p) => ({ componente: { id: p.id }, resuelto: false })), order: { fecha: 'DESC' } });

    const resultado = [];
    for (const pieza of reportadas) {
      const votos = new Map(filasVotos.filter((v) => v.componenteId === pieza.id).map((v) => [v.recomendadoId, v.votos]));
      const opciones = await this.configurador.opciones(pieza.categoria.codigo, ids);
      const actual = opciones.find((o) => o.id === pieza.id);
      const precioMaximo = Math.round((actual.precio + Math.max(actual.precio * MARGEN_PRECIO, MARGEN_MINIMO)) * 100) / 100;

      const alternativas = [];
      const descartadas = [];
      for (const o of opciones.filter((x) => x.id !== pieza.id)) {
        const motivo = this.motivoDescarte(pieza, o, reportes, precioMaximo);
        if (!motivo) alternativas.push({ ...this.resumenOpcion(o, actual.precio), votos: votos.get(o.id) ?? 0 });
        else if (votos.has(o.id)) descartadas.push({ nombre: o.nombre, votos: votos.get(o.id), motivo });
      }
      alternativas.sort(
        (a, b) => b.votos - a.votos || Math.abs(a.diferencia) - Math.abs(b.diferencia) || b.puntaje - a.puntaje,
      );

      resultado.push({
        pieza: { id: pieza.id, nombre: pieza.nombre, marca: pieza.marca, categoria: pieza.categoria.nombre, precio: actual.precio, imagen: actual.imagen },
        reportes: reportes.get(pieza.id),
        incidentes: incidentes.filter((i) => i.componente.id === pieza.id).map((i) => this.vista(i)),
        precioMaximo,
        alternativas: alternativas.slice(0, MAXIMO_SUGERENCIAS),
        descartadas,
      });
    }
    return resultado;
  }

  // Devuelve por qué una opción NO sirve como reemplazo (o null si sirve)
  private motivoDescarte(actual: Componente, o: any, reportes: Map<number, number>, precioMaximo: number): string | null {
    if (!o.compatible) return `No es compatible con tu armado: ${o.motivo}`;
    // Sin ofertas se usa el precio de referencia (igual que el configurador); con ofertas, debe haber stock
    if (o.tieneOfertas && !o.enStock) return 'Está agotado en todas las tiendas';
    if (reportes.has(o.id)) return 'También tiene problemas reportados';
    if (o.precio > precioMaximo) return `Cuesta $${o.precio.toFixed(2)}, más que el máximo de $${precioMaximo.toFixed(2)}`;
    if (actual.categoria.codigo === 'FUENTE') {
      if ((o.potenciaW ?? 0) < (actual.potenciaW ?? 0)) return `Entrega ${o.potenciaW} W, menos que los ${actual.potenciaW} W de tu fuente`;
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

  // Lo que se muestra de un incidente (sin datos de la cuenta)
  private vista(i: Incidente) {
    return {
      id: i.id,
      usuario: i.usuario?.nombre ?? 'Cuenta eliminada',
      componente: { id: i.componente.id, nombre: i.componente.nombre, marca: i.componente.marca, categoria: i.componente.categoria?.nombre },
      tipo: i.tipo,
      nombreTipo: TIPOS_INCIDENTE[i.tipo as keyof typeof TIPOS_INCIDENTE] ?? i.tipo,
      descripcion: i.descripcion,
      recomendado: i.recomendado ? { id: i.recomendado.id, nombre: i.recomendado.nombre, marca: i.recomendado.marca } : null,
      resuelto: i.resuelto,
      fecha: i.fecha,
    };
  }
}
