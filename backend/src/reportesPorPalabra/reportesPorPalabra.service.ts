import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Incidente } from '../incidentes/incidente.entity';
import { IncidentesService } from '../incidentes/incidentes.service';
import { BuscarPorPalabraDto } from './reportesPorPalabra.dto';

// Quita tildes y pasa a minúsculas: "CRÍTICO" y "critico" quedan iguales.
// SQLite LIKE no ignora las tildes, por eso la comparación se hace aquí.
export const normalizar = (texto: string) =>
  texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

@Injectable()
export class ReportesPorPalabraService {
  constructor(
    @InjectRepository(Incidente) private readonly repo: Repository<Incidente>,
    private readonly incidentes: IncidentesService,
  ) {}

  // Comentarios cuya descripción contiene la palabra. Abiertos primero, luego los más recientes.
  // Con componenteId solo mira los de ese componente, con el mismo criterio que IncidentesService.deComponente.
  async buscar({ palabra, enComentarios = true, componenteId }: BuscarPorPalabraDto) {
    if (!enComentarios) return [];
    const buscada = normalizar(palabra);
    const lista = await this.repo.find({
      where: componenteId ? [{ componente: { id: componenteId } }, { conComponente: { id: componenteId } }] : undefined,
      order: { resuelto: 'ASC', fecha: 'DESC' },
    });
    return lista.filter((i) => normalizar(i.descripcion).includes(buscada)).map((i) => this.incidentes.vista(i));
  }
}
