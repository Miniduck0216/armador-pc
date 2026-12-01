import { Get, HttpCode, Param, ParseIntPipe, Patch } from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';
import { IncidentesService } from '../incidentes/incidentes.service';
import { ZonaAdmin } from './zona-admin';

// Panel: incidentes que reportan los usuarios (los revisa quien gestiona los reportes)
@ZonaAdmin('Incidentes', 'reportes.gestionar')
export class IncidentesAdminController {
  constructor(private readonly incidentes: IncidentesService) {}

  @Get('incidentes')
  listar() {
    return this.incidentes.listar();
  }

  @Patch('incidentes/:id/resolver')
  @HttpCode(200)
  @ApiOperation({ summary: 'Marca un incidente como resuelto: deja de contar al recomendar cambios' })
  async resolver(@Param('id', ParseIntPipe) id: number) {
    await this.incidentes.resolver(id);
    return { ok: true };
  }
}
