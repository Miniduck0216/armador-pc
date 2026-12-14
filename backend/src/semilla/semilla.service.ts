import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Not, Repository } from 'typeorm';
import { randomBytes } from 'crypto';
import { Categoria } from '../categorias/categoria.entity';
import { Componente } from '../componentes/componente.entity';
import { ReglaCompatibilidad } from '../reglas/regla-compatibilidad.entity';
import { Tienda } from '../precios/entidades/tienda.entity';
import { Oferta } from '../precios/entidades/oferta.entity';
import { Incidente } from '../incidentes/incidente.entity';
import { Usuario } from '../usuarios/usuario.entity';
import { UsuariosService } from '../usuarios/usuarios.service';
import { ConfiguradorService } from '../configurador/configurador.service';
import { CATEGORIAS, COMPONENTES, REGLAS, TIENDAS } from './datos-catalogo';
import { PROCESADORES } from './datos-procesadores';
import { PLANTILLAS, REPORTEROS } from './datos-incidentes';
import { BUSQUEDAS, fotoPara } from './extras';
import { FOTO_CATEGORIA } from './imagenes';

export const ADMIN = { correo: 'admin@armadorpc.com', contrasena: 'Admin12345' };
export const DEMO = { correo: 'demo@armadorpc.com', contrasena: 'Demo12345' };

// Precio de cada tienda frente al precio de referencia (fijo, para que la demo sea igual siempre)
const FACTORES = [0.97, 1.02, 0.99, 1.04];

// Llena la base de datos la primera vez que arranca el proyecto
@Injectable()
export class SemillaService implements OnApplicationBootstrap {
  private readonly log = new Logger('Semilla');

  constructor(
    @InjectRepository(Categoria) private readonly categorias: Repository<Categoria>,
    @InjectRepository(Componente) private readonly componentes: Repository<Componente>,
    @InjectRepository(ReglaCompatibilidad) private readonly reglas: Repository<ReglaCompatibilidad>,
    @InjectRepository(Tienda) private readonly tiendas: Repository<Tienda>,
    @InjectRepository(Oferta) private readonly ofertas: Repository<Oferta>,
    @InjectRepository(Incidente) private readonly incidentes: Repository<Incidente>,
    @InjectRepository(Usuario) private readonly cuentas: Repository<Usuario>,
    private readonly usuarios: UsuariosService,
    private readonly configurador: ConfiguradorService,
  ) {}

  async onApplicationBootstrap() {
    if ((await this.categorias.count()) === 0) await this.sembrarCatalogo();
    await this.asegurarCuentas();
    await this.asegurarTiendas();
    await this.asegurarComentarios();
  }

  private async sembrarCatalogo() {
    const guardadas = await this.categorias.save(
      CATEGORIAS.map((c) => this.categorias.create({ ...c, imagenUrl: FOTO_CATEGORIA[c.codigo]?.url })),
    );
    const porCodigo = new Map(guardadas.map((c) => [c.codigo, c]));
    await this.componentes.save(
      [...PROCESADORES, ...COMPONENTES].map(({ cat, ...datos }) => {
        const foto = fotoPara({ ...datos, cat });
        return this.componentes.create({
          ...datos,
          categoria: porCodigo.get(cat),
          imagenUrl: foto.url,
          imagenCredito: foto.credito,
          busqueda: BUSQUEDAS[datos.nombre],
        });
      }),
    );
    await this.reglas.save(REGLAS.map((r) => this.reglas.create(r)));
    this.log.log(`Catálogo inicial: ${PROCESADORES.length + COMPONENTES.length} componentes y ${REGLAS.length} reglas`);
  }

  // Cuentas de prueba (y los administradores de antes conservan su rol)
  private async asegurarCuentas() {
    if (!(await this.usuarios.existe(ADMIN.correo))) await this.usuarios.crear('Administrador', ADMIN.correo, ADMIN.contrasena, 'admin');
    else await this.cuentas.update({ correo: ADMIN.correo }, { rol: 'admin' });
    if (!(await this.usuarios.existe(DEMO.correo))) await this.usuarios.crear('Usuario de prueba', DEMO.correo, DEMO.contrasena);
    await this.cuentas.update({ rol: IsNull() as any }, { rol: 'usuario' });
  }

  // Solo quedan las tiendas de demostración y cada componente tiene precio en 2 o 3 de ellas
  private async asegurarTiendas() {
    const nombres = TIENDAS.map((t) => t.nombre);
    const sobran = (await this.tiendas.find()).filter((t) => !nombres.includes(t.nombre));
    if (sobran.length) await this.tiendas.remove(sobran); // sus ofertas se borran en cascada
    for (const t of TIENDAS) {
      if (!(await this.tiendas.findOneBy({ nombre: t.nombre }))) await this.tiendas.save(this.tiendas.create(t));
    }
    const tiendas = await this.tiendas.find({ order: { id: 'ASC' } });
    const conOferta = new Set((await this.ofertas.createQueryBuilder('o').select('o.componenteId', 'id').getRawMany()).map((f) => f.id));
    const nuevas: Oferta[] = [];
    for (const c of await this.componentes.find()) {
      if (conOferta.has(c.id)) continue;
      // Tiendas que lo venden: siempre 3 de las 4, y una de ellas agotada cada cierto número
      tiendas.filter((_, i) => i !== c.id % tiendas.length).forEach((tienda, i) => {
        const factor = FACTORES[(c.id + i) % FACTORES.length];
        nuevas.push(this.ofertas.create({ componente: c, tienda, precio: Math.round(c.precio * factor * 100) / 100, enStock: (c.id + i) % 7 !== 0 }));
      });
    }
    if (nuevas.length) await this.ofertas.save(nuevas);
  }

  // Un comentario por componente: qué le pasó a un usuario al usarlo con otra pieza compatible
  private async asegurarComentarios() {
    if (await this.incidentes.exist({ where: { conComponente: Not(IsNull()) } })) return;
    for (const r of REPORTEROS) {
      // Cuentas de ejemplo solo para firmar los comentarios (contraseña aleatoria, no se usan para ingresar)
      if (!(await this.usuarios.existe(r.correo))) await this.usuarios.crear(r.nombre, r.correo, randomBytes(12).toString('base64url'));
    }
    const autores = await Promise.all(REPORTEROS.map((r) => this.cuentas.findOneBy({ correo: r.correo })));
    const todos = await this.componentes.find({ order: { id: 'ASC' } });
    const nuevos: Incidente[] = [];

    for (const [i, c] of todos.entries()) {
      const plantillas = PLANTILLAS[c.categoria.codigo];
      if (!plantillas) continue;
      const [catOtro, tipo, texto] = plantillas[i % plantillas.length];
      // La otra pieza es una que el configurador considera compatible con este componente
      const posibles = (await this.configurador.opciones(catOtro, [c.id])).filter((o) => o.compatible);
      if (!posibles.length) continue;
      const otro = todos.find((x) => x.id === posibles[i % posibles.length].id);
      // Dos de cada tres usuarios recomiendan una pieza de la misma categoría que sí funcione con la otra
      let recomendado: Componente | null = null;
      if (i % 3 !== 2) {
        const alternativas = (await this.configurador.opciones(c.categoria.codigo, [otro.id]))
          .filter((o) => o.compatible && o.id !== c.id)
          .sort((a, b) => Math.abs(a.precio - c.precio) - Math.abs(b.precio - c.precio));
        recomendado = alternativas.length ? todos.find((x) => x.id === alternativas[0].id) : null;
      }
      nuevos.push(this.incidentes.create({
        usuario: autores[i % autores.length],
        componente: c,
        conComponente: otro,
        tipo,
        descripcion: texto.replace('{otro}', `${otro.marca} ${otro.nombre}`),
        recomendado,
      }));
    }
    // Un usuario tiene un comentario por componente: si ya existía uno antiguo, se reemplaza
    for (const n of nuevos) {
      const viejo = await this.incidentes.findOne({ where: { usuario: { id: n.usuario.id }, componente: { id: n.componente.id } } });
      if (viejo) n.id = viejo.id;
    }
    await this.incidentes.save(nuevos);
    this.log.log(`Comentarios de prueba: ${nuevos.length} (uno por componente)`);
  }
}
