import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Armado } from './armado.entity';
import { ArmadosService } from './armados.service';
import { ArmadosController } from './armados.controller';
import { ConfiguradorModule } from '../configurador/configurador.module';
import { IncidentesModule } from '../incidentes/incidentes.module';

@Module({
  imports: [TypeOrmModule.forFeature([Armado]), ConfiguradorModule, IncidentesModule],
  providers: [ArmadosService],
  controllers: [ArmadosController],
  exports: [ArmadosService],
})
export class ArmadosModule {}
