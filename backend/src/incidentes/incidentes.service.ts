import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Incidente, TIPOS_INCIDENTE } from './incidente.entity';
import { IncidenteDto } from './incidente.dto';
import { Componente } from '../catalogo/componente.entity';
import { ComponentesService } from '../catalogo/componentes.service';
import { Usuario } from '../usuarios/usuario.entity';

const marcas = (n: number) => Array(n).fill('?').join(', ');

// Choque: un incidente abierto entre dos piezas (A falló al usarla con B)
export interface Choque {
  piezaId: number; // la pieza que se está evaluando
  conId: number; // la otra pieza del par
  conNombre: string;
  tipo: string; // nombre legible del tipo
  clave: string; // tipo tal como se guarda (falla, ruido…)
  descripcion: string;
  usuario: string;
}

@Injectable()
export class IncidentesService {
  constructor(
    @InjectRepository(Incidente) private readonly repo: Repository<Incidente>,
    private readonly componentes: ComponentesService,
  ) {}

  // ---------- Lo que reportan los usuarios ----------

  // Comentarios donde aparece el componente: como pieza que falló o como la otra pieza del par
  async deComponente(componenteId: number) {
    const lista = await this.repo.find({
      where: [{ componente: { id: componenteId } }, { conComponente: { id: componenteId } }],
      order: { resuelto: 'ASC', fecha: 'DESC' },
    });
    return lista.map((i) => this.vista(i));
  }

  // Crea el reporte del usuario o actualiza el que ya tenía para ese componente
  async reportar(componenteId: number, usuario: Usuario, dto: IncidenteDto) {
    const componente = await this.componentes.obtener(componenteId);
    let recomendado: Componente | null = null;
    let conComponente: Componente | null = null;
    if (dto.recomendadoId) {
      if (dto.recomendadoId === componenteId) throw new BadRequestException('Recomienda una pieza distinta a la que falló');
      recomendado = await this.componentes.obtener(dto.recomendadoId);
      if (recomendado.categoria.codigo !== componente.categoria.codigo) {
        throw new BadRequestException(`La pieza recomendada debe ser de la misma categoría (${componente.categoria.nombre})`);
      }
    }
    if (dto.conComponenteId) {
      conComponente = await this.componentes.obtener(dto.conComponenteId);
      if (conComponente.categoria.codigo === componente.categoria.codigo) {
        throw new BadRequestException('El componente con el que pasó debe ser de otra categoría');
      }
    }
    const existente = await this.repo.findOne({ where: { usuario: { id: usuario.id }, componente: { id: componenteId } } });
    const incidente = existente ?? this.repo.create({ usuario, componente });
    Object.assign(incidente, { tipo: dto.tipo, descripcion: dto.descripcion, recomendado, conComponente, resuelto: false });
    await this.repo.save(incidente);
    return { ok: true, mensaje: existente ? 'Actualizamos tu comentario. ¡Gracias!' : 'Gracias, tu comentario ayudará a otros a elegir mejor.' };
  }

  // ---------- Panel ----------

  async listar() {
    return (await this.repo.find({ order: { resuelto: 'ASC', fecha: 'DESC' } })).map((i) => this.vista(i));
  }

  async resolver(id: number) {
    const incidente = await this.repo.findOneBy({ id });
    if (!incidente) throw new NotFoundException('El incidente no existe');
    incidente.resuelto = true;
    await this.repo.save(incidente);
  }

  // ---------- Consultas entre tablas que usa el core ----------

  // Choques de cada candidato con las piezas ya elegidas. Cruza incidentes con componentes
  // en los dos sentidos: el candidato falló con una elegida, o una elegida falló con el candidato.
  async choques(candidatos: number[], elegidas: number[]): Promise<Map<number, Choque[]>> {
    const mapa = new Map<number, Choque[]>();
    if (!candidatos.length || !elegidas.length) return mapa;
    const filas: Choque[] = await this.repo.query(
      `SELECT i.componenteId AS piezaId, i.conComponenteId AS conId, c.marca || ' ' || c.nombre AS conNombre,
              i.tipo, i.descripcion, u.nombre AS usuario
         FROM incidentes i
         JOIN componentes c ON c.id = i.conComponenteId
         JOIN usuarios u ON u.id = i.usuarioId
        WHERE i.resuelto = 0 AND i.componenteId IN (${marcas(candidatos.length)}) AND i.conComponenteId IN (${marcas(elegidas.length)})
       UNION ALL
       SELECT i.conComponenteId AS piezaId, i.componenteId AS conId, c.marca || ' ' || c.nombre AS conNombre,
              i.tipo, i.descripcion, u.nombre AS usuario
         FROM incidentes i
         JOIN componentes c ON c.id = i.componenteId
         JOIN usuarios u ON u.id = i.usuarioId
        WHERE i.resuelto = 0 AND i.conComponenteId IN (${marcas(candidatos.length)}) AND i.componenteId IN (${marcas(elegidas.length)})`,
      [...candidatos, ...elegidas, ...candidatos, ...elegidas],
    );
    for (const f of filas) mapa.set(f.piezaId, [...(mapa.get(f.piezaId) ?? []), { ...f, clave: f.tipo, tipo: TIPOS_INCIDENTE[f.tipo as keyof typeof TIPOS_INCIDENTE] ?? f.tipo }]);
    return mapa;
  }

  // Cuántos comentarios abiertos tiene cada componente (de cualquier combinación)
  async reportesAbiertos(ids: number[]): Promise<Map<number, number>> {
    if (!ids.length) return new Map();
    const filas: { componenteId: number; total: number }[] = await this.repo.query(
      `SELECT componenteId, COUNT(*) AS total FROM incidentes
        WHERE resuelto = 0 AND componenteId IN (${marcas(ids.length)}) GROUP BY componenteId`,
      ids,
    );
    return new Map(filas.map((f) => [f.componenteId, f.total]));
  }

  // Por qué piezas recomiendan cambiar cada componente, con sus votos
  async votos(ids: number[]): Promise<Map<number, Map<number, number>>> {
    const mapa = new Map<number, Map<number, number>>();
    if (!ids.length) return mapa;
    const filas: { componenteId: number; recomendadoId: number; votos: number }[] = await this.repo.query(
      `SELECT componenteId, recomendadoId, COUNT(*) AS votos FROM incidentes
        WHERE resuelto = 0 AND recomendadoId IS NOT NULL AND componenteId IN (${marcas(ids.length)})
        GROUP BY componenteId, recomendadoId ORDER BY votos DESC`,
      ids,
    );
    for (const f of filas) mapa.set(f.componenteId, (mapa.get(f.componenteId) ?? new Map()).set(f.recomendadoId, f.votos));
    return mapa;
  }

  // Incidentes completos de ciertas piezas (para mostrarlos en las recomendaciones)
  async abiertosDe(ids: number[]) {
    if (!ids.length) return [];
    return (await this.repo.find({ where: { componente: { id: In(ids) }, resuelto: false }, order: { fecha: 'DESC' } })).map((i) => this.vista(i));
  }

  // Lo que se muestra de un incidente (sin datos de la cuenta). También la usa ReportesPorPalabraService
  vista(i: Incidente) {
    const pieza = (c: Componente | null) => (c ? { id: c.id, nombre: c.nombre, marca: c.marca, categoria: c.categoria?.nombre } : null);
    return {
      id: i.id,
      usuario: i.usuario?.nombre ?? 'Cuenta eliminada',
      componente: pieza(i.componente),
      conComponente: pieza(i.conComponente),
      tipo: i.tipo,
      nombreTipo: TIPOS_INCIDENTE[i.tipo as keyof typeof TIPOS_INCIDENTE] ?? i.tipo,
      descripcion: i.descripcion,
      recomendado: pieza(i.recomendado),
      resuelto: i.resuelto,
      fecha: i.fecha,
    };
  }
}
