import { Module } from '@nestjs/common';
import { IncidentesModule } from '../incidentes/incidentes.module';
import { ReportesPorPalabraService } from './reportesPorPalabra.service';
import { ReportesPorPalabraController } from './reportesPorPalabra.controller';

// Usa el repositorio de Incidente y la vista pública que exporta IncidentesModule
@Module({
  imports: [IncidentesModule],
  providers: [ReportesPorPalabraService],
  controllers: [ReportesPorPalabraController],
})
export class ReportesPorPalabraModule {}
