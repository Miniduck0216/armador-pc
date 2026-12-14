import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException, createParamDecorator } from '@nestjs/common';
import { Usuario } from '../usuarios/usuario.entity';

// Decorador para recibir al usuario que ingresó: metodo(@UsuarioActual() u: Usuario)
export const UsuarioActual = createParamDecorator(
  (_dato: unknown, ctx: ExecutionContext): Usuario => ctx.switchToHttp().getRequest().usuario,
);

// Exige que haya una sesión iniciada
@Injectable()
export class AutenticadoGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    if (!ctx.switchToHttp().getRequest().usuario) {
      throw new UnauthorizedException('Debes iniciar sesión para continuar');
    }
    return true;
  }
}

// Exige el rol administrador (se usa junto con AutenticadoGuard)
@Injectable()
export class SoloAdminGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const usuario: Usuario = ctx.switchToHttp().getRequest().usuario;
    if (!usuario) throw new UnauthorizedException('Debes iniciar sesión para continuar');
    if (usuario.rol !== 'admin') throw new ForbiddenException('Solo un administrador puede hacer esto');
    return true;
  }
}
