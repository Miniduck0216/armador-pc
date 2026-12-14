import { BadRequestException, Body, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';
import { UsuarioActual } from '../auth/guardias';
import { publico } from '../auth/auth.controller';
import { validarODetener } from '../comun/validar';
import { ROLES, Rol, Usuario } from '../usuarios/usuario.entity';
import { UsuariosService } from '../usuarios/usuarios.service';
import { UsuarioAdminDto } from './dto/usuario-admin.dto';
import { ZonaAdmin } from './zona-admin';

// Panel: cuentas de usuario (crear, cambiar su rol, activar o desactivar)
@ZonaAdmin('Usuarios')
export class UsuariosAdminController {
  constructor(private readonly usuarios: UsuariosService) {}

  @Get('usuarios')
  async lista(@UsuarioActual() actual: Usuario) {
    return (await this.usuarios.listar()).map((u) => ({
      ...publico(u),
      activo: u.activo,
      fechaRegistro: u.fechaRegistro,
      ultimoIngreso: u.ultimoIngreso,
      esYo: u.id === actual.id,
    }));
  }

  @Post('usuarios')
  @ApiOperation({ summary: 'Crea una cuenta con validación de correo, contraseña y rol en el servidor' })
  async crear(@Body() cuerpo: any) {
    const dto = await validarODetener(UsuarioAdminDto, cuerpo);
    const creado = await this.usuarios.crear(dto.nombre, dto.correo, dto.contrasena, dto.rol);
    return { id: creado.id };
  }

  @Patch('usuarios/:id')
  @ApiOperation({ summary: 'Cambia el rol o activa/desactiva una cuenta: { rol?, activo? }' })
  async cambiar(@Param('id', ParseIntPipe) id: number, @Body() cuerpo: { rol?: Rol; activo?: boolean }, @UsuarioActual() actual: Usuario) {
    // Nadie puede modificarse a sí mismo (evita quedarse sin administradores)
    if (id === actual.id) throw new BadRequestException('No puedes cambiar tu propia cuenta');
    if (cuerpo.rol !== undefined && !ROLES.includes(cuerpo.rol)) throw new BadRequestException('Elige un rol válido');
    const cambios: { rol?: Rol; activo?: boolean } = {};
    if (cuerpo.rol) cambios.rol = cuerpo.rol;
    if (typeof cuerpo.activo === 'boolean') cambios.activo = cuerpo.activo;
    await this.usuarios.cambiar(id, cambios);
    return { ok: true };
  }
}
