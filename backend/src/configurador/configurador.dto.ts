import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsInt, IsOptional, IsString } from 'class-validator';

export class ResumenDto {
  @ApiProperty({ example: [1, 7, 20], description: 'Ids de las piezas elegidas (una por categoría)' })
  @IsArray() @ArrayMaxSize(20) @Type(() => Number) @IsInt({ each: true })
  piezas: number[];

  @ApiPropertyOptional({ enum: ['juegos', 'trabajo'], default: 'juegos' })
  @IsOptional() @IsIn(['juegos', 'trabajo'])
  uso?: 'juegos' | 'trabajo';
}

export class OpcionesDto {
  @ApiProperty({ example: 'GPU', description: 'Código de la categoría' })
  @IsString()
  categoria: string;

  @ApiPropertyOptional({ example: '1,7', description: 'Ids ya elegidos, separados por coma' })
  @IsOptional() @IsString()
  piezas?: string;

  @ApiPropertyOptional({ example: 'rtx' })
  @IsOptional() @IsString()
  buscar?: string;

  @ApiPropertyOptional({ enum: ['recomendado', 'precio', 'precio_desc', 'rendimiento', 'nombre'], default: 'recomendado' })
  @IsOptional() @IsIn(['recomendado', 'precio', 'precio_desc', 'rendimiento', 'nombre'])
  orden?: string;
}
