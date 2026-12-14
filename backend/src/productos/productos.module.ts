import { Module } from '@nestjs/common';
import { ProductosService } from './productos.service';
import { ProductosApiController } from './productos-api.controller';
import { ComponentesModule } from '../componentes/componentes.module';
import { CategoriasModule } from '../categorias/categorias.module';
import { PreciosModule } from '../precios/precios.module';

@Module({
  imports: [ComponentesModule, CategoriasModule, PreciosModule],
  providers: [ProductosService],
  controllers: [ProductosApiController],
  exports: [ProductosService],
})
export class ProductosModule {}
