import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { Usuario } from './usuario.entity';
import { UsuariosService } from './usuarios.service';
import { AuthService, LimiteIntentosService } from './auth.service';
import { AuthController } from './auth.controller';
import { AutenticadoGuard, SoloAdminGuard } from './sesion';

const SECRETO = process.env.JWT_SECRETO || 'cambia-este-secreto-en-produccion';
if (!process.env.JWT_SECRETO) {
  // En producción no se permite el secreto por defecto: cualquiera que lo conozca podría firmar sesiones
  if (process.env.NODE_ENV === 'production') throw new Error('Define JWT_SECRETO antes de publicar el proyecto');
  console.warn('Aviso: usando el secreto de sesión por defecto. Define JWT_SECRETO para producción.');
}

// Cuentas, inicio de sesión (cookie con JWT) y guardias de acceso
@Module({
  imports: [TypeOrmModule.forFeature([Usuario]), JwtModule.register({ secret: SECRETO, signOptions: { expiresIn: '8h' } })],
  providers: [UsuariosService, AuthService, LimiteIntentosService, AutenticadoGuard, SoloAdminGuard],
  controllers: [AuthController],
  exports: [UsuariosService, AuthService, AutenticadoGuard, SoloAdminGuard, TypeOrmModule],
})
export class UsuariosModule {}
