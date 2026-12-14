import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { validacionApi } from '../comun/validacion-api.pipe';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { ProductosService } from './productos.service';
import { FiltrosProductoDto } from './dto/filtros.dto';

// API pública del catálogo
@ApiTags('Catálogo')
@Controller('api')
export class ProductosApiController {
  constructor(private readonly productos: ProductosService) {}

  @Get('categorias')
  @ApiOperation({ summary: 'Categorías con número de referencias y precio mínimo' })
  categorias() {
    return this.productos.categoriasConConteo();
  }

  @Get('componentes')
  @ApiOperation({ summary: 'Catálogo filtrado, ordenado y paginado' })
  listar(@Query(validacionApi) filtros: FiltrosProductoDto) {
    return this.productos.listar(filtros);
  }

  @Get('componentes/:id')
  @ApiOperation({ summary: 'Ficha de un componente con sus ofertas' })
  detalle(@Param('id', ParseIntPipe) id: number) {
    return this.productos.detalle(id);
  }

  @Get('buscar')
  @ApiOperation({ summary: 'Búsqueda rápida para el buscador del encabezado' })
  @ApiQuery({ name: 'q', example: 'ryzen 7' })
  buscar(@Query('q') q: string) {
    return this.productos.buscar(q);
  }
}
