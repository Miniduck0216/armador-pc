import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SemillaService } from './semilla.service';
import { CatalogoModule } from '../catalogo/catalogo.module';
import { ConfiguradorModule } from '../configurador/configurador.module';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { IncidentesModule } from '../incidentes/incidentes.module';

@Module({
  imports: [CatalogoModule, UsuariosModule, IncidentesModule, ConfiguradorModule, TypeOrmModule],
  providers: [SemillaService],
})
export class SemillaModule {}
