import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SemillaService } from './semilla.service';
import { CategoriasModule } from '../categorias/categorias.module';
import { ComponentesModule } from '../componentes/componentes.module';
import { ReglasModule } from '../reglas/reglas.module';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { PreciosModule } from '../precios/precios.module';
import { IncidentesModule } from '../incidentes/incidentes.module';
import { ConfiguradorModule } from '../configurador/configurador.module';

@Module({
  imports: [CategoriasModule, ComponentesModule, ReglasModule, UsuariosModule, PreciosModule, IncidentesModule, ConfiguradorModule, TypeOrmModule],
  providers: [SemillaService],
})
export class SemillaModule {}
