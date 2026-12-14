import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CategoriasModule } from './categorias/categorias.module';
import { ComponentesModule } from './componentes/componentes.module';
import { ReglasModule } from './reglas/reglas.module';
import { ArmadosModule } from './armados/armados.module';
import { IncidentesModule } from './incidentes/incidentes.module';
import { SemillaModule } from './semilla/semilla.module';
import { UsuariosModule } from './usuarios/usuarios.module';
import { AuthModule } from './auth/auth.module';
import { PreciosModule } from './precios/precios.module';
import { ProductosModule } from './productos/productos.module';
import { ConfiguradorModule } from './configurador/configurador.module';
import { UsuarioActualMiddleware } from './auth/usuario-actual.middleware';
import { CatalogoAdminController } from './admin/catalogo-admin.controller';
import { UsuariosAdminController } from './admin/usuarios-admin.controller';
import { IncidentesAdminController } from './admin/incidentes-admin.controller';
import { InicioController } from './inicio.controller';

@Module({
  imports: [
    // MODELO: SQLite. Toda la base de datos es un archivo (backend/armadorpc.db)
    TypeOrmModule.forRoot({
      type: 'better-sqlite3',
      database: process.env.BASE_DATOS || 'armadorpc.db',
      autoLoadEntities: true,
      synchronize: true, // crea y actualiza las tablas automáticamente (solo para desarrollo)
    }),
    UsuariosModule,
    AuthModule,
    CategoriasModule,
    ComponentesModule,
    ReglasModule,
    PreciosModule,
    ProductosModule,
    IncidentesModule,
    ConfiguradorModule,
    ArmadosModule,
    SemillaModule,
  ],
  controllers: [
    InicioController,
    // Panel de administración: un controlador por sección
    CatalogoAdminController,
    UsuariosAdminController,
    IncidentesAdminController,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(UsuarioActualMiddleware).forRoutes('*');
  }
}
