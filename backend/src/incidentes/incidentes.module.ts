import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Incidente } from './incidente.entity';
import { IncidentesService } from './incidentes.service';
import { IncidentesController } from './incidentes.controller';
import { CatalogoModule } from '../catalogo/catalogo.module';

@Module({
  imports: [TypeOrmModule.forFeature([Incidente]), CatalogoModule],
  providers: [IncidentesService],
  controllers: [IncidentesController],
  exports: [IncidentesService, TypeOrmModule],
})
export class IncidentesModule {}
