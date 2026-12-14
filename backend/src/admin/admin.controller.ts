import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { validarODetener } from '../comun';
import { AutenticadoGuard, SoloAdminGuard, UsuarioActual } from '../usuarios/sesion';
import { publico } from '../usuarios/auth.controller';
import { ROLES, Rol, Usuario } from '../usuarios/usuario.entity';
import { UsuariosService } from '../usuarios/usuarios.service';
import { ComponentesService } from '../catalogo/componentes.service';
import { ComponenteAdminDto } from '../catalogo/componente.dto';
import { CAMPOS_POR_CATEGORIA } from '../catalogo/campos-categoria';
import { Componente } from '../catalogo/componente.entity';
import { ReglasService } from '../configurador/compatibilidad.service';
import { IncidentesService } from '../incidentes/incidentes.service';
import { UsuarioAdminDto } from './admin.dto';

// ZONA SEGURA: todo el panel exige sesión iniciada y el rol administrador.
// Secciones: componentes (CRUD), reglas (lectura), incidentes y usuarios.
@ApiTags('Administración')
@ApiCookieAuth('sesion')
@Controller('api/admin')
@UseGuards(AutenticadoGuard, SoloAdminGuard)
export class AdminController {
  constructor(
    private readonly componentes: ComponentesService,
    private readonly reglas: ReglasService,
    private readonly incidentes: IncidentesService,
    private readonly usuarios: UsuariosService,
  ) {}

  // ---------- Componentes ----------

  // Categorías para el desplegable y qué campos técnicos pide cada una
  @Get('catalogo/campos')
  async campos() {
    const categorias = (await this.componentes.categoriasEditables()).map((c) => ({ id: c.id, codigo: c.codigo, nombre: c.nombre }));
    return { categorias, campos: CAMPOS_POR_CATEGORIA, zocalos: await this.componentes.zocalos() };
  }

  @Get('catalogo')
  async catalogo(@Query('categoria') categoria?: string) {
    if (categoria && !/^[A-Z]{2,10}$/.test(categoria)) throw new BadRequestException('Categoría no válida');
    const lista = await this.componentes.listar(categoria || undefined);
    return lista.map((c: Componente) => ({
      id: c.id,
      nombre: c.nombre,
      marca: c.marca,
      precio: c.precio,
      consumoW: c.consumoW,
      puntajeRendimiento: c.puntajeRendimiento,
      busqueda: c.busqueda,
      categoria: { id: c.categoria.id, codigo: c.categoria.codigo, nombre: c.categoria.nombre },
      // Solo los datos técnicos que usa su categoría (zócalo, formato, potencia…)
      tecnicos: Object.fromEntries((CAMPOS_POR_CATEGORIA[c.categoria.codigo] ?? []).map((f) => [f.campo, c[f.campo]])),
    }));
  }

  @Post('catalogo')
  @ApiOperation({ summary: 'Crea un componente (campos técnicos validados según la categoría)' })
  async crearComponente(@Body() cuerpo: any) {
    const c = await this.componentes.crear(await validarODetener(ComponenteAdminDto, cuerpo));
    return { id: c.id };
  }

  @Put('catalogo/:id')
  async editarComponente(@Param('id', ParseIntPipe) id: number, @Body() cuerpo: any) {
    await this.componentes.actualizar(id, await validarODetener(ComponenteAdminDto, cuerpo));
    return { id };
  }

  @Delete('catalogo/:id')
  @HttpCode(204)
  async eliminarComponente(@Param('id', ParseIntPipe) id: number) {
    await this.componentes.eliminar(id);
  }

  // ---------- Reglas de compatibilidad (solo lectura) ----------

  @Get('reglas')
  reglasCompatibilidad() {
    return this.reglas.listar();
  }

  // ---------- Incidentes ----------

  @Get('incidentes')
  listarIncidentes() {
    return this.incidentes.listar();
  }

  @Patch('incidentes/:id/resolver')
  @HttpCode(200)
  @ApiOperation({ summary: 'Marca un incidente como resuelto: deja de contar al recomendar cambios' })
  async resolver(@Param('id', ParseIntPipe) id: number) {
    await this.incidentes.resolver(id);
    return { ok: true };
  }

  // ---------- Usuarios ----------

  @Get('usuarios')
  async listarUsuarios(@UsuarioActual() actual: Usuario) {
    return (await this.usuarios.listar()).map((u) => ({
      ...publico(u),
      activo: u.activo,
      fechaRegistro: u.fechaRegistro,
      ultimoIngreso: u.ultimoIngreso,
      esYo: u.id === actual.id,
    }));
  }

  @Post('usuarios')
  @ApiOperation({ summary: 'Crea una cuenta con validación de correo, contraseña y rol' })
  async crearUsuario(@Body() cuerpo: any) {
    const dto = await validarODetener(UsuarioAdminDto, cuerpo);
    const creado = await this.usuarios.crear(dto.nombre, dto.correo, dto.contrasena, dto.rol);
    return { id: creado.id };
  }

  @Patch('usuarios/:id')
  @ApiOperation({ summary: 'Cambia el rol o activa/desactiva una cuenta: { rol?, activo? }' })
  async cambiarUsuario(@Param('id', ParseIntPipe) id: number, @Body() cuerpo: { rol?: Rol; activo?: boolean }, @UsuarioActual() actual: Usuario) {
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
