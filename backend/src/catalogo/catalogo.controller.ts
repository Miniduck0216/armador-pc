import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { validacionApi } from '../comun';
import { ProductosService } from './productos.service';
import { FiltrosProductoDto } from './filtros.dto';

// API pública del catálogo
@ApiTags('Catálogo')
@Controller('api')
export class CatalogoController {
  constructor(private readonly productos: ProductosService) {}

  @Get('inicio')
  @ApiOperation({ summary: 'Categorías y cifras para la portada' })
  async inicio() {
    const categorias = await this.productos.categoriasConConteo();
    return {
      categorias,
      cifras: {
        referencias: categorias.reduce((t, c) => t + c.referencias, 0),
        ofertas: categorias.reduce((t, c) => t + c.ofertas, 0),
      },
    };
  }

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
