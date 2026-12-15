import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { validacionApi } from '../comun';
import { ReportesPorPalabraService } from './reportesPorPalabra.service';
import { BuscarPorPalabraDto } from './reportesPorPalabra.dto';

// Búsqueda pública de comentarios (incidentes) por una palabra de su descripción
@ApiTags('Incidentes')
@Controller('api/incidentes')
export class ReportesPorPalabraController {
  constructor(private readonly reportes: ReportesPorPalabraService) {}

  @Get('buscar')
  @ApiOperation({
    summary: 'Comentarios que contienen una palabra (ignora tildes y mayúsculas)',
    description: 'Busca en todos los comentarios o, con componenteId, solo en los de ese componente (como pieza que falló o como la otra pieza). Abiertos primero, luego los más recientes.',
  })
  buscar(@Query(validacionApi) q: BuscarPorPalabraDto) {
    return this.reportes.buscar(q);
  }
}
