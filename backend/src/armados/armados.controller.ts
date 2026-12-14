import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post, Put, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ArmadosService } from './armados.service';
import { AutenticadoGuard, UsuarioActual } from '../usuarios/sesion';
import { Usuario } from '../usuarios/usuario.entity';
import { ConfiguradorService } from '../configurador/configurador.service';

// Armados guardados por cada usuario (zona protegida)
@ApiTags('Armados guardados')
@ApiCookieAuth('sesion')
@Controller('api/armados')
@UseGuards(AutenticadoGuard)
export class ArmadosController {
  constructor(private readonly armados: ArmadosService) {}

  @Get()
  @ApiOperation({ summary: 'Armados del usuario con su precio de hoy' })
  listar(@UsuarioActual() usuario: Usuario) {
    return this.armados.listarDe(usuario.id);
  }

  @Post('revisar')
  @HttpCode(200)
  @ApiOperation({ summary: 'Antes de publicar: piezas que chocan según los comentarios y por cuáles cambiarlas' })
  revisar(@Body() cuerpo: { piezas?: number[] | string }) {
    return this.armados.recomendar(ConfiguradorService.ids(cuerpo.piezas));
  }

  @Post()
  @ApiOperation({ summary: 'Guarda (publica) un armado: { nombre, piezas: [ids] }' })
  async crear(@Body() cuerpo: { nombre?: string; piezas?: number[] | string }, @UsuarioActual() usuario: Usuario) {
    const armado = await this.armados.crear(usuario, cuerpo.nombre, ConfiguradorService.ids(cuerpo.piezas));
    return { id: armado.id };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalle de un armado con precios, compatibilidad y comentarios de hoy' })
  detalle(@Param('id', ParseIntPipe) id: number, @UsuarioActual() usuario: Usuario) {
    return this.armados.detalle(id, usuario);
  }

  @Put(':id/piezas')
  @ApiOperation({ summary: 'Cambia las piezas del armado: { piezas: [ids] }' })
  piezas(@Param('id', ParseIntPipe) id: number, @Body() cuerpo: { piezas?: number[] | string }, @UsuarioActual() usuario: Usuario) {
    return this.armados.actualizarPiezas(id, usuario, ConfiguradorService.ids(cuerpo.piezas));
  }

  @Delete(':id')
  @HttpCode(204)
  async eliminar(@Param('id', ParseIntPipe) id: number, @UsuarioActual() usuario: Usuario) {
    await this.armados.eliminar(id, usuario);
  }
}
