import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, Length, Min } from 'class-validator';

// Búsqueda por palabra en los comentarios: /api/incidentes/buscar?palabra=critico&enComentarios=true
// En la ficha de un componente se agrega &componenteId=5 para buscar solo en sus comentarios
export class BuscarPorPalabraDto {
  @ApiProperty({ example: 'critico', description: 'Palabra que debe aparecer en el comentario (sin importar tildes ni mayúsculas)' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Escribe la palabra que quieres buscar' })
  @Length(2, 50, { message: 'La palabra debe tener entre 2 y 50 caracteres' })
  palabra: string;

  // Casilla "Buscar en comentarios" del catálogo. En la URL llega como texto: 'true' o 'false'
  @ApiPropertyOptional({ default: true, description: 'Casilla "Buscar en comentarios"; con false no se busca nada' })
  @IsOptional()
  @Transform(({ value }) => (value === 'true' || value === true ? true : value === 'false' || value === false ? false : value))
  @IsBoolean({ message: 'El valor de "enComentarios" debe ser true o false' })
  enComentarios?: boolean;

  // Ficha del componente: solo sus comentarios, como pieza que falló o como la otra pieza del par
  @ApiPropertyOptional({ example: 5, description: 'Id del componente; limita la búsqueda a los comentarios donde aparece como pieza que falló o como la otra pieza' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El componente debe ser un número entero mayor o igual a 1' })
  @Min(1, { message: 'El componente debe ser un número entero mayor o igual a 1' })
  componenteId?: number;
}
