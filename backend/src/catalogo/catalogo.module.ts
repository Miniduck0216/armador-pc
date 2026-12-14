import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Categoria } from './categoria.entity';
import { Componente } from './componente.entity';
import { Oferta, Tienda } from './oferta.entity';
import { CategoriasService } from './categorias.service';
import { ComponentesService } from './componentes.service';
import { PreciosService } from './precios.service';
import { ProductosService } from './productos.service';
import { CatalogoController } from './catalogo.controller';

// Catálogo: categorías, componentes, tiendas con sus ofertas y la API pública del catálogo
@Module({
  imports: [TypeOrmModule.forFeature([Categoria, Componente, Tienda, Oferta])],
  providers: [CategoriasService, ComponentesService, PreciosService, ProductosService],
  controllers: [CatalogoController],
  exports: [CategoriasService, ComponentesService, PreciosService, ProductosService, TypeOrmModule],
})
export class CatalogoModule {}
