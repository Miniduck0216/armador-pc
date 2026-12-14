import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ProductosService } from './productos/productos.service';

// Datos de la portada en una sola petición
@ApiTags('Catálogo')
@Controller('api')
export class InicioController {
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
}
