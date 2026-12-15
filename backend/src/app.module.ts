import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsuariosModule } from './usuarios/usuarios.module';
import { CatalogoModule } from './catalogo/catalogo.module';
import { ConfiguradorModule } from './configurador/configurador.module';
import { IncidentesModule } from './incidentes/incidentes.module';
import { ReportesPorPalabraModule } from './reportesPorPalabra/reportesPorPalabra.module';
import { ArmadosModule } from './armados/armados.module';
import { SemillaModule } from './semilla/semilla.module';
import { UsuarioActualMiddleware } from './usuarios/sesion';
import { AdminController } from './admin/admin.controller';

@Module({
  imports: [
    // MODELO: SQLite. Toda la base de datos es un archivo (backend/armadorpc.db)
    TypeOrmModule.forRoot({
      type: 'better-sqlite3',
      database: process.env.BASE_DATOS || 'armadorpc.db',
      autoLoadEntities: true,
      synchronize: true, // crea y actualiza las tablas automáticamente (solo para desarrollo)
    }),
    UsuariosModule, // cuentas y sesión
    CatalogoModule, // categorías, componentes y ofertas
    ConfiguradorModule, // core: reglas de compatibilidad y recomendaciones
    IncidentesModule, // comentarios entre dos piezas
    ReportesPorPalabraModule, // búsqueda de comentarios por palabra
    ArmadosModule, // armados guardados
    SemillaModule, // datos de prueba al arrancar
  ],
  controllers: [AdminController], // panel de administración
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(UsuarioActualMiddleware).forRoutes('*');
  }
}
