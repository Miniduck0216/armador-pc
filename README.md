# ArmadorPC – Configurador de PC con compatibilidad y comentarios (MVC con NestJS)

Aplicación web para armar una computadora pieza por pieza. Mientras eliges, te recomienda la pieza que mejor encaja con lo que ya tienes, revisa que todo sea compatible y te avisa si otros usuarios tuvieron problemas al usar juntas dos de tus piezas. Está hecha con el patrón **Modelo – Vista – Controlador**.

- **Deploy:** _https://armadorpc.onrender.com_
- **Video:** _https://youtu.be/EWQa9NILkZE_

## Tecnologías

- Node.js 22 + NestJS 10 (API REST, documentada con Swagger)
- TypeORM + SQLite (better-sqlite3); los datos de prueba se cargan solos al iniciar
- HTML, Sass con BEM y JavaScript, compilados con Vite
- class-validator para validar los datos en el servidor
- bcryptjs y JWT en cookie HttpOnly para las sesiones
- Render para el despliegue

## Estructura MVC

```
armador-pc/
├── backend/                          # API (puerto 3000)
│   ├── consultas-compatibilidad.sql  # las consultas del core para probar en DB Browser
│   └── src/
│       ├── main.ts                   # arranca NestJS y sirve el frontend compilado
│       ├── app.module.ts             # junta los 6 módulos
│       ├── comun.ts                  # validación y forma de los errores
│       ├── configurador/             # CORE: reglas de compatibilidad, recomendaciones y rendimiento
│       ├── incidentes/               # CORE: comentarios de usuarios entre dos piezas
│       ├── armados/                  # armados guardados; cada módulo tiene la misma forma:
│       │   ├── armado.entity.ts      #   MODELO: la tabla (TypeORM)
│       │   ├── armados.service.ts    #   MODELO: reglas del negocio
│       │   └── armados.controller.ts #   CONTROLADOR: rutas /api/armados
│       ├── catalogo/                 # categorías, componentes, tiendas y ofertas
│       ├── usuarios/                 # cuentas, inicio de sesión y guardias
│       ├── admin/                    # panel: un solo controlador (zona solo admin)
│       └── semilla/                  # datos de prueba
├── frontend/                         # VISTA (puerto 5173 en desarrollo)
│   ├── *.html                        # inicio, componentes, producto, configurador, armado, cuenta, admin…
│   └── src/
│       ├── styles.scss               # solo junta las partes de Sass
│       ├── sass/                     # variables, mixins, base y un archivo por bloque BEM
│       ├── js/                       # util (api, formato, iconos, estado), layout, tarjetas, incidentes
│       └── paginas/                  # JS de cada página (admin.js tiene todo el panel)
├── package.json                      # corre backend y frontend a la vez
└── render.yaml
```

| Capa | Qué hace aquí |
|------|---------------|
| Modelo | Entidades (`*.entity.ts`) y servicios (`*.service.ts`): tablas, consultas, compatibilidad y puntajes. |
| Vista | Páginas HTML con Sass que piden datos a la API y los muestran. |
| Controlador | Recibe la petición, valida con DTOs, llama al servicio y responde JSON. |

Los estilos usan BEM estricto (`bloque__elemento--modificador`) con un archivo por bloque en `sass/bloques/`, un solo punto de quiebre en `_variables.scss`, mapas con `@each` y placeholders.

## Core: tres consultas entre tablas

### 1. Compatibilidad (`reglas_compatibilidad` × `componentes`)

`CompatibilidadService.verificar()` lee las reglas de la tabla y compara un dato de una pieza con un dato de otra. Para agregar una regla se inserta una fila; no se cambia código.

| Regla | Qué compara | Tipo |
|-------|-------------|------|
| Zócalo del procesador y la placa | `CPU.zocalo` con `PLACA.zocalo` | igual |
| Memoria de la placa | `RAM.tipoMemoria` con `PLACA.tipoMemoria` | igual |
| Memoria del procesador | `RAM.tipoMemoria` dentro de `CPU.tipoMemoria` | contiene |
| Placa y caja | `PLACA.formato` dentro de `CAJA.formatosSoportados` | contiene |
| Tarjeta gráfica y caja | `GPU.longitudMm` ≤ `CAJA.longitudMaxGpuMm` | menor_igual |
| Montaje del disipador | `CPU.zocalo` dentro de `REFRIG.zocalosSoportados` | contiene |
| Calor del procesador | `CPU.consumoW` ≤ `REFRIG.capacidadTermicaW` | menor_igual |
| Fuente | consumo total × 1,25 ≤ `FUENTE.potenciaW` | suma_consumo |

### 2. Recomendaciones en vivo (`componentes` × `ofertas` × `reglas` × `incidentes`)

`ConfiguradorService.opciones()` y `recomendaciones()` ordenan las piezas de cada categoría para lo que ya elegiste:

1. Primero las **compatibles** (consulta 1).
2. Luego las que **no tienen comentarios de problemas con tus piezas**: cruza `incidentes` con tus piezas en los dos sentidos (`IncidentesService.choques()`).
3. Luego la de **mejor rendimiento por dólar**, con el mejor precio de `ofertas`.

En el configurador, cada categoría vacía muestra la pieza recomendada con un botón **Agregar**, y el selector marca la mejor con la etiqueta **Recomendada**. Si eliges una combinación comentada, aparece el aviso al momento.

### 3. Comentarios al guardar (`incidentes` × `armado_componentes` × `componentes`)

Cada comentario guarda qué pieza falló (`componenteId`), **con qué otra pieza** (`conComponenteId`), qué pasó y por cuál la cambiaría (`recomendadoId`). Al guardar un armado, `ArmadosService.recomendar()`:

1. Busca pares de piezas del armado que otro usuario comentó.
2. Para cada pieza comentada propone hasta 3 reemplazos que sean compatibles, no choquen con el resto, cuesten parecido (hasta 30 % o $30 más) y tengan la misma potencia (rinden al menos el 90 %; en fuentes, igual o más vatios).
3. Primero van las que recomendaron los usuarios (votos de `recomendadoId`). Lo que recomendaron y no encaja se muestra con el motivo.

Cada sugerencia es una tarjeta con foto, precio, diferencia y el botón **Cambiar**. Las tres consultas están en `backend/consultas-compatibilidad.sql` para probarlas en DB Browser for SQLite.

## Roles

| Rol | Qué puede hacer |
|-----|-----------------|
| Administrador | Entra al panel: componentes, reglas, comentarios (marcar resueltos) y usuarios |
| Usuario | Arma su PC, guarda armados y comenta problemas de las piezas |

Los controladores del panel usan `@ZonaAdmin(...)`, que exige sesión y `SoloAdminGuard` en cada petición.

## Validación en el servidor

| Dato | Regla |
|------|-------|
| Contraseña | 8 a 72 caracteres, con letras y números; se cifra antes de guardarse |
| Correo | Formato válido, máximo 120 caracteres, no repetido |
| Comentario | Tipo válido, 10 a 300 caracteres; la otra pieza de otra categoría y la recomendada de la misma |
| Componente | Todos los datos técnicos de su categoría, dentro de rango, sin repetir marca y modelo |

Si algo no cumple, la API responde `400` y no guarda nada.

## Rutas

| Ruta | Descripción |
|------|-------------|
| `GET /` | Página de inicio |
| `GET /configurador.html` | Configurador con recomendaciones |
| `GET /admin.html` | Panel de administración |
| `GET /api/docs` | Documentación de la API (Swagger) |
| `POST /api/auth/ingresar` | Inicia sesión |
| `POST /api/configurador/resumen` | Total, compatibilidad, rendimiento y combinaciones comentadas |
| `GET /api/configurador/opciones?categoria=&piezas=` | Piezas de una categoría ordenadas para recomendar |
| `GET /api/configurador/recomendaciones?piezas=` | La mejor pieza para cada categoría que falta |
| `POST /api/armados/revisar` | Antes de guardar: piezas comentadas y por cuáles cambiarlas |
| `POST /api/armados` / `PUT /api/armados/:id/piezas` | Guarda un armado o cambia sus piezas |
| `GET`, `POST /api/componentes/:id/incidentes` | Ver o escribir comentarios de una pieza |
| `GET`, `POST`, `PUT`, `DELETE /api/admin/catalogo` | CRUD de componentes |
| `GET /api/admin/reglas` | Reglas de compatibilidad |
| `GET /api/admin/incidentes` · `PATCH …/:id/resolver` | Comentarios y marcarlos resueltos |
| `GET`, `POST`, `PATCH /api/admin/usuarios` | Cuentas y su rol |

## Ejecutar en local

```bash
npm run instalar                       # instala raíz, backend y frontend
cp backend/.env.example backend/.env   # en PowerShell: copy backend\.env.example backend\.env
npm run dev                            # API en :3000 y web en :5173
```

Abrir http://localhost:5173. En PowerShell, si sale "la ejecución de scripts está deshabilitada", usar `npm.cmd`.

| Rol | Correo | Contraseña |
|-----|--------|------------|
| Administrador | admin@armadorpc.com | Admin12345 |
| Usuario | demo@armadorpc.com | Demo12345 |

## Casos de prueba

| Prueba | Dato enviado | Resultado |
|--------|--------------|-----------|
| Configurador | Core i3-12100F + MSI PRO B760M-A DDR4 | Compatibles, pero avisa: "Con la MSI PRO B760M-A DDR4 no arrancaba hasta que actualicé la BIOS" |
| Recomendaciones | Core i3-12100F elegido | Placa recomendada: ASUS ROG Strix Z790-E (la B760M baja por el comentario) |
| Guardar | El mismo armado | Propone Core i5-12400F (1 voto) y avisa qué otras se salen del precio |
| Comentario | Sin sesión | `401` |
| Comentario | Tipo `xx` y texto `corta` | `400` Elige qué tipo de problema tuviste |
| Nuevo usuario | Rol `jefe` | `400` Elige un rol válido |
| Nuevo usuario | Correo ya registrado | `409` Ya existe una cuenta con ese correo |
| Ruta `/api/admin` | Sin sesión / sesión de Usuario | `401` / `403` |
| Nuevo componente | Placa madre sin datos técnicos | `400` Falta: Zócalo. Falta: Tipo de memoria. Falta: Formato |
| Eliminar componente | Usado en un armado | `400` No se puede eliminar: está en 1 armado(s) guardado(s) |

## Despliegue en Render

1. Subir el proyecto a GitHub.
2. En Render: **New → Blueprint** y elegir el repositorio (lee el `render.yaml`).
3. Build command: `npm install --include=dev && npm install --include=dev --prefix backend && npm install --include=dev --prefix frontend && npm run build`
4. Start command: `npm start`
5. Plan Free → **Deploy**.

El backend sirve también el frontend compilado, así que todo queda en una sola dirección. Render genera `JWT_SECRETO` solo. En el plan Free la base vuelve a los datos de prueba cada vez que el servicio se reinicia, y la primera visita tarda porque el servicio se duerme.

Comprobación: `https://armadorpc.onrender.com/api/inicio` debe responder JSON.
