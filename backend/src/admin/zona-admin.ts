import { applyDecorators, Controller, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { AutenticadoGuard, SoloAdminGuard } from '../auth/guardias';

// ZONA SEGURA: todos los controladores del panel usan este decorador.
// Exige sesión iniciada y el rol administrador.
export const ZonaAdmin = (seccion: string) =>
  applyDecorators(
    ApiTags(`Administración · ${seccion}`),
    ApiCookieAuth('sesion'),
    Controller('api/admin'),
    UseGuards(AutenticadoGuard, SoloAdminGuard),
  );
