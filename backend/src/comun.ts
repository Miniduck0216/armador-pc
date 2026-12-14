import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger, BadRequestException, ValidationPipe } from '@nestjs/common';
import { Response } from 'express';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

// Todas las respuestas de error tienen la misma forma: { estado, mensaje }
@Catch()
export class FiltroErrores implements ExceptionFilter {
  private readonly log = new Logger('Errores');

  catch(error: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    if (error instanceof HttpException) {
      const respuesta = error.getResponse() as any;
      const mensaje = Array.isArray(respuesta?.message) ? respuesta.message.join('. ') : respuesta?.message ?? error.message;
      return res.status(error.getStatus()).json({ estado: error.getStatus(), mensaje });
    }
    this.log.error(error instanceof Error ? error.stack : String(error));
    return res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ estado: 500, mensaje: 'Ocurrió un error inesperado en el servidor' });
  }
}

// Validación de la API con mensajes en español. Los mensajes propios (en español,
// empiezan con mayúscula) se conservan; los de class-validator en inglés se reemplazan.
export const validacionApi = new ValidationPipe({
  transform: true,
  whitelist: true,
  exceptionFactory: (errores) =>
    new BadRequestException(
      [
        ...new Set(
          errores.flatMap((e) =>
            Object.values(e.constraints ?? {}).map((m) => (/^[a-z]/.test(m) ? `El parámetro "${e.property}" no es válido` : m)),
          ),
        ),
      ],
    ),
});

// Valida los datos de un formulario contra una clase DTO y devuelve
// la instancia lista para usar junto con los mensajes de error en español.
export async function validarFormulario<T extends object>(clase: new () => T, datos: any) {
  const dto = plainToInstance(clase, datos ?? {});
  const resultado = await validate(dto, { whitelist: true });
  // Los mensajes por defecto de class-validator están en inglés (empiezan con el nombre
  // del campo en minúscula); se reemplazan por un mensaje genérico en español.
  const errores = resultado.flatMap((e) =>
    Object.values(e.constraints ?? {}).map((m) => (/^[a-z]/.test(m) ? `El valor de "${e.property}" no es válido` : m)),
  );
  return { dto, errores };
}

// Evita redirecciones a sitios externos: solo se permiten rutas internas
export function rutaSegura(ruta: string | undefined, porDefecto = '/') {
  if (!ruta || !ruta.startsWith('/') || ruta.startsWith('//') || ruta.includes('\\')) return porDefecto;
  return ruta;
}

// Igual que validarFormulario, pero si hay errores responde 400 con la lista de mensajes.
// Así cada ruta del panel queda en una sola línea: const dto = await validarODetener(Dto, cuerpo);
export async function validarODetener<T extends object>(clase: new () => T, datos: any) {
  const { dto, errores } = await validarFormulario(clase, datos);
  if (errores.length) throw new BadRequestException(errores);
  return dto;
}
