import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Oferta } from './entidades/oferta.entity';

export interface ResumenPrecio {
  mejor: number | null; // mejor precio con stock (o el mejor sin stock si ninguna tiene)
  tienda: { id: number; nombre: string; color: string } | null;
  ofertas: number; // tiendas que lo venden
  hayStock: boolean;
}

// Consultas de precios: mejor oferta de cada pieza y ofertas por tienda
@Injectable()
export class PreciosService {
  constructor(
    @InjectRepository(Oferta) private readonly ofertas: Repository<Oferta>,
    private readonly db: DataSource,
  ) {}

  // Mejor precio de cada componente cruzando ofertas con tiendas. Si no se pasan ids, de todos.
  async mejoresPrecios(ids?: number[]): Promise<Map<number, ResumenPrecio>> {
    if (ids && !ids.length) return new Map();
    const filtro = ids ? `WHERE o.componenteId IN (${ids.map(() => '?').join(',')})` : '';
    const filas: { cid: number; precio: number; enStock: number; tid: number; nombre: string; color: string }[] =
      await this.db.query(
        `SELECT o.componenteId AS cid, o.precio, o.enStock, t.id AS tid, t.nombre, t.color
           FROM ofertas o JOIN tiendas t ON t.id = o.tiendaId ${filtro}`,
        ids ?? [],
      );

    const mapa = new Map<number, ResumenPrecio>();
    for (const o of filas) {
      const enStock = !!o.enStock;
      const r = mapa.get(o.cid) ?? { mejor: null, tienda: null, ofertas: 0, hayStock: false };
      r.ofertas++;
      // Se prefiere una oferta con stock; entre iguales, la más barata
      const mejora = r.mejor === null || (enStock && !r.hayStock) || (enStock === r.hayStock && o.precio < r.mejor);
      if (mejora) {
        r.mejor = o.precio;
        r.hayStock = enStock;
        r.tienda = { id: o.tid, nombre: o.nombre, color: o.color };
      }
      mapa.set(o.cid, r);
    }
    return mapa;
  }

  // Ofertas de un componente: primero con stock, luego del más barato al más caro
  async ofertasDe(componenteId: number) {
    const lista = await this.ofertas.find({ where: { componente: { id: componenteId } } });
    const vistas = lista
      .map((o) => ({ id: o.id, tienda: { id: o.tienda.id, nombre: o.tienda.nombre, color: o.tienda.color, sitioWeb: o.tienda.sitioWeb }, precio: o.precio, enStock: o.enStock, esMejor: false }))
      .sort((a, b) => Number(b.enStock) - Number(a.enStock) || a.precio - b.precio);
    if (vistas.length) vistas[0].esMejor = true;
    return vistas;
  }
}
