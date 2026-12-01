import { Body, Controller, Get, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IncidentesService } from './incidentes.service';
import { IncidenteDto } from './dto/incidente.dto';
import { AutenticadoGuard, UsuarioActual } from '../auth/guardias';
import { Usuario } from '../usuarios/usuario.entity';
import { validarODetener } from '../comun/validar';

// Incidentes que reportan los usuarios desde la ficha de un componente
@ApiTags('Incidentes')
@Controller('api/componentes')
export class IncidentesController {
  constructor(private readonly incidentes: IncidentesService) {}

  @Get(':id/incidentes')
  @ApiOperation({ summary: 'Problemas que otros usuarios reportaron de este componente' })
  listar(@Param('id', ParseIntPipe) id: number) {
    return this.incidentes.deComponente(id);
  }

  @Post(':id/incidentes')
  @UseGuards(AutenticadoGuard)
  @ApiCookieAuth('sesion')
  @ApiOperation({ summary: 'Reporta un problema: { tipo, descripcion, recomendadoId? }' })
  async reportar(@Param('id', ParseIntPipe) id: number, @Body() cuerpo: any, @UsuarioActual() usuario: Usuario) {
    return this.incidentes.reportar(id, usuario, await validarODetener(IncidenteDto, cuerpo));
  }
}
