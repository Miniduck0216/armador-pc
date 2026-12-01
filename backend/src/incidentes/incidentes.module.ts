import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Incidente } from './incidente.entity';
import { IncidentesService } from './incidentes.service';
import { IncidentesController } from './incidentes.controller';
import { ComponentesModule } from '../componentes/componentes.module';
import { ConfiguradorModule } from '../configurador/configurador.module';

@Module({
  imports: [TypeOrmModule.forFeature([Incidente]), ComponentesModule, ConfiguradorModule],
  providers: [IncidentesService],
  controllers: [IncidentesController],
  exports: [IncidentesService, TypeOrmModule],
})
export class IncidentesModule {}
