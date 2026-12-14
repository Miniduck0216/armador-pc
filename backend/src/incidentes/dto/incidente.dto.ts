import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Length, Min } from 'class-validator';
import { TIPOS_INCIDENTE } from '../incidente.entity';

// Lo que envía el usuario al reportar un problema de un componente
export class IncidenteDto {
  @IsIn(Object.keys(TIPOS_INCIDENTE), { message: 'Elige qué tipo de problema tuviste' })
  tipo: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(10, 300, { message: 'Cuenta qué pasó en 10 a 300 caracteres' })
  descripcion: string;

  // Opcional: id de la pieza que recomienda en su lugar (misma categoría)
  @IsOptional()
  @Transform(({ value }) => (value === '' || value === null ? undefined : value))
  @Type(() => Number)
  @IsInt({ message: 'La pieza recomendada no es válida' })
  @Min(1, { message: 'La pieza recomendada no es válida' })
  recomendadoId?: number;

  // Opcional: id del componente con el que pasó el problema (otra categoría)
  @IsOptional()
  @Transform(({ value }) => (value === '' || value === null ? undefined : value))
  @Type(() => Number)
  @IsInt({ message: 'El componente con el que pasó no es válido' })
  @Min(1, { message: 'El componente con el que pasó no es válido' })
  conComponenteId?: number;
}
