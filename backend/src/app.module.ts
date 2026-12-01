import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { CategoriasModule } from './categorias/categorias.module';
import { ComponentesModule } from './componentes/componentes.module';
import { ReglasModule } from './reglas/reglas.module';
import { ArmadosModule } from './armados/armados.module';
import { IncidentesModule } from './incidentes/incidentes.module';
import { SemillaModule } from './semilla/semilla.module';
import { UsuariosModule } from './usuarios/usuarios.module';
import { AuthModule } from './auth/auth.module';
import { ProcesadoresModule } from './procesadores/procesadores.module';
import { ComunidadModule } from './comunidad/comunidad.module';
import { PreciosModule } from './precios/precios.module';
import { ProductosModule } from './productos/productos.module';
import { ConfiguradorModule } from './configurador/configurador.module';
import { PedidoModule } from './pedido/pedido.module';
import { ConfiguracionesModule } from './configuraciones/configuraciones.module';
import { GuiasModule } from './guias/guias.module';
import { HerramientasModule } from './herramientas/herramientas.module';
import { NotificacionesModule } from './notificaciones/notificaciones.module';
import { UsuarioActualMiddleware } from './auth/usuario-actual.middleware';
import { CuentaController } from './cuenta/cuenta.controller';
import { TableroController } from './admin/tablero.controller';
import { CatalogoAdminController } from './admin/catalogo-admin.controller';
import { PreciosAdminController } from './admin/precios-admin.controller';
import { UsuariosAdminController } from './admin/usuarios-admin.controller';
import { RolesAdminController } from './admin/roles-admin.controller';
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
    ScheduleModule.forRoot(),
    UsuariosModule,
    AuthModule,
    CategoriasModule,
    ComponentesModule,
    ReglasModule,
    ComunidadModule,
    PreciosModule,
    ProcesadoresModule,
    ProductosModule,
    ConfiguradorModule,
    PedidoModule,
    ConfiguracionesModule,
    GuiasModule,
    HerramientasModule,
    NotificacionesModule,
    IncidentesModule,
    ArmadosModule,
    SemillaModule,
  ],
  controllers: [
    InicioController,
    CuentaController,
    // Panel de administración: un controlador por sección
    TableroController,
    CatalogoAdminController,
    PreciosAdminController,
    UsuariosAdminController,
    RolesAdminController,
    IncidentesAdminController,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(UsuarioActualMiddleware).forRoutes('*');
  }
}
