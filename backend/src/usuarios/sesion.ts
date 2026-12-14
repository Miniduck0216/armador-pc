import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException, createParamDecorator, NestMiddleware } from '@nestjs/common';
import { Usuario } from './usuario.entity';
import { NextFunction, Request, Response } from 'express';
import { AuthService, COOKIE_SESION } from './auth.service';
import { UsuariosService } from './usuarios.service';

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

// Se ejecuta en cada petición: si la cookie de sesión es válida, deja al usuario
// en req.usuario para que lo usen los guardias y los controladores.
@Injectable()
export class UsuarioActualMiddleware implements NestMiddleware {
  constructor(
    private readonly auth: AuthService,
    private readonly usuarios: UsuariosService,
  ) {}

  async use(req: Request, res: Response, next: NextFunction) {
    const token = req.cookies?.[COOKIE_SESION];
    const datos = token ? this.auth.leerToken(token) : null;
    if (datos) {
      const usuario = await this.usuarios.buscarPorId(datos.sub);
      if (usuario?.activo) req['usuario'] = usuario;
      else this.auth.cerrarSesion(res);
    }
    next();
  }
}
