import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReglaCompatibilidad } from './regla.entity';
import { ConfiguradorService } from './configurador.service';
import { CompatibilidadService, ReglasService } from './compatibilidad.service';
import { RendimientoService } from './rendimiento.service';
import { ConfiguradorController } from './configurador.controller';
import { CatalogoModule } from '../catalogo/catalogo.module';
import { IncidentesModule } from '../incidentes/incidentes.module';

// Core: reglas de compatibilidad, resumen del armado y recomendaciones en vivo
@Module({
  imports: [TypeOrmModule.forFeature([ReglaCompatibilidad]), CatalogoModule, IncidentesModule],
  providers: [ConfiguradorService, CompatibilidadService, ReglasService, RendimientoService],
  controllers: [ConfiguradorController],
  exports: [ConfiguradorService, ReglasService, TypeOrmModule],
})
export class ConfiguradorModule {}
