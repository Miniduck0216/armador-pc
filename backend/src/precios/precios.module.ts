import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Tienda } from './entidades/tienda.entity';
import { Oferta } from './entidades/oferta.entity';
import { PreciosService } from './precios.service';

@Module({
  imports: [TypeOrmModule.forFeature([Tienda, Oferta])],
  providers: [PreciosService],
  exports: [PreciosService, TypeOrmModule],
})
export class PreciosModule {}
