# ArmadorPC – Configurador de PC y comparador de precios (MVC con NestJS)

Aplicación web para armar una computadora pieza por pieza. Revisa que las piezas sean compatibles, calcula el rendimiento y muestra el precio más bajo de cada pieza en tiendas de Ecuador. Tiene un panel de administración con roles y permisos, y un flujo donde un técnico revisa cada armado. Está hecha con el patrón **Modelo – Vista – Controlador**.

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
│   └── src/
│       ├── main.ts                   # arranca NestJS y sirve el frontend compilado
│       ├── armados/                  # cada módulo tiene la misma forma:
│       │   ├── armado.entity.ts      #   MODELO: la tabla (TypeORM)
│       │   ├── armados.service.ts    #   MODELO: reglas del negocio
│       │   ├── armados.controller.ts #   CONTROLADOR: rutas /api/armados
│       │   └── dto/                  #   validación de lo que llega
│       ├── configurador/             # compatibilidad, rendimiento y armado automático
│       ├── componentes/              # catálogo de piezas
│       ├── incidentes/               # problemas reportados y reemplazos recomendados
│       ├── usuarios/                 # Usuario, Rol y Permiso
│       ├── auth/                     # ingreso, sesiones y PermisosGuard
│       ├── admin/                    # panel: un controlador por sección
│       └── semilla/                  # datos de prueba
├── frontend/                         # VISTA (puerto 5173 en desarrollo)
│   ├── *.html                        # una página por pantalla
│   └── src/
│       ├── styles.scss               # solo junta las partes de Sass
│       ├── sass/                     # variables, mixins, base y un archivo por bloque BEM
│       ├── js/                       # piezas comunes: api, layout, tarjetas…
│       └── paginas/                  # JS de cada página
│           └── admin/roles/          # modelo.js, vista.js y controlador.js
├── docs/                             # especificación funcional y diagramas
├── package.json                      # corre backend y frontend a la vez
└── render.yaml
```

| Capa | Qué hace aquí |
|------|---------------|
| Modelo | Entidades (`*.entity.ts`) y servicios (`*.service.ts`): tablas, compatibilidad, puntajes y precios. |
| Vista | Páginas HTML con Sass que piden datos a la API y los muestran. No guardan nada por su cuenta. |
| Controlador | Recibe la petición, valida con DTOs, llama al servicio y responde JSON. |

La pantalla de **Roles y permisos** repite el patrón dentro del frontend: `modelo.js` guarda el estado y habla con la API, `vista.js` solo arma el HTML y `controlador.js` escucha los clics.

Los estilos usan BEM estricto (`bloque__elemento--modificador`) con un archivo por bloque en `sass/bloques/`, un solo punto de quiebre en `_variables.scss` y mixins con `@each`, `@for` y placeholders.

## Reglas

### Compatibilidad

| Regla | Qué revisa |
|-------|-----------|
| Zócalo del procesador y la placa | Que el socket coincida (AM5, LGA1700…) |
| Memoria de la placa | DDR4 o DDR5 según la placa |
| Memoria del procesador | Que el procesador admita ese tipo de RAM |
| Placa y caja | ATX, Micro-ATX o Mini-ITX |
| Tarjeta gráfica y caja | Que el largo de la tarjeta entre en la caja |
| Refrigeración | Que sirva para el zócalo y disipe el calor del procesador |
| Fuente | Que cubra el consumo total con margen |

Las reglas están guardadas en la tabla `reglas_compatibilidad`.

### Flujo de revisión del armado

| Estado | Quién actúa | Acciones |
|--------|-------------|----------|
| Borrador | Dueño | Editar piezas, enviar a revisión |
| Enviado a revisión | Técnico | Tomar revisión |
| En revisión | Técnico que la tomó | Aprobar, devolver o rechazar |
| Por corregir | Dueño | Editar piezas y reenviar |
| Aprobado / Rechazado | Nadie | Estado final |

- Solo se envían armados compatibles, y nadie revisa su propio armado.
- Devolver o rechazar pide un motivo de al menos 5 caracteres.
- Cada cambio queda en `historial_armados` y genera un aviso en la campana.

### Recomendación por incidentes

Los usuarios reportan problemas de una pieza (falla, inestabilidad, sobrecalentamiento, rendimiento o ruido) y pueden recomendar otra de la misma categoría. Al enviar un armado a revisión, el sistema busca las piezas reportadas y propone hasta 3 reemplazos que sean compatibles con el resto, cuesten parecido (hasta 30 % o $30 más) y rindan al menos el 90 %. Primero salen los más votados. Cada sugerencia tiene un botón **Cambiar** que reemplaza la pieza en el armado.

### Roles y permisos

| Rol | Permisos iniciales |
|-----|--------------------|
| Administrador | Todos (no se pueden quitar) |
| Técnico | Panel, componentes, reglas, precios, revisar armados y reportes |
| Usuario | Ninguno del panel: arma su PC, guarda armados y escribe reseñas |

Cada ruta del panel declara su permiso con `@Permisos(...)` y `PermisosGuard` lo revisa en cada petición. A una persona se le pueden agregar o quitar permisos sueltos: permisos efectivos = rol + agregados − quitados.

### Validación en el servidor

| Dato | Regla |
|------|-------|
| Contraseña | 8 a 72 caracteres, con letras y números; se cifra antes de guardarse |
| Correo | Formato válido, máximo 120 caracteres, no repetido |
| Enlace de una oferta | Solo `http` o `https` |
| Precio de una oferta | Entre 0,01 y 100 000 |
| Componente | Todos los datos técnicos de su categoría, dentro de rango, sin repetir marca y modelo |

Si algo no cumple, la API responde `400` y no guarda nada.

## Rutas

| Ruta | Descripción |
|------|-------------|
| `GET /` | Página de inicio |
| `GET /configurador.html` | Configurador pieza por pieza |
| `GET /pedido.html` | Lista de compra por tienda |
| `GET /admin.html` | Panel de administración |
| `GET /api/docs` | Documentación de la API (Swagger) |
| `POST /api/auth/ingresar` | Inicia sesión |
| `POST /api/configurador/resumen` | Total, compatibilidad y rendimiento de un armado |
| `GET /api/pedido?ids=1,2,3` | Mejor tienda para cada pieza |
| `POST /api/armados/:id/flujo` | `enviar`, `tomar`, `aprobar`, `devolver` o `rechazar` |
| `PUT /api/armados/:id/piezas` | Cambia las piezas (solo en Borrador o Por corregir) |
| `GET /api/armados/:id/incidentes` | Piezas reportadas y reemplazos recomendados |
| `GET /api/revisiones` | Bandeja del técnico |
| `GET`, `POST /api/componentes/:id/incidentes` | Ver o reportar problemas de una pieza |
| `GET`, `POST`, `PUT`, `DELETE /api/admin/catalogo` | CRUD de componentes |
| `GET /api/admin/componentes?categoria=` | Desplegable dependiente para cargar precios |
| `POST /api/admin/ofertas` | Guarda un precio manual |
| `GET`, `POST /api/admin/usuarios` | Lista y crea cuentas |
| `GET`, `POST`, `PUT`, `DELETE /api/admin/roles` | Roles y sus permisos |
| `PUT /api/admin/permisos-usuarios/:id` | Permisos de una persona |
| `PATCH /api/admin/incidentes/:id/resolver` | Marca un incidente como resuelto |

La lista completa está en `/api/docs`.

## Ejecutar en local

```bash
npm run instalar                       # instala raíz, backend y frontend
cp backend/.env.example backend/.env   # en PowerShell: copy backend\.env.example backend\.env
npm run dev                            # API en :3000 y web en :5173
```

Abrir http://localhost:5173

- `npm run demo`: igual, pero con tiendas y precios simulados (no necesita internet).
- `npm run prueba`: pruebas del emparejador de productos.
- En PowerShell, si sale "la ejecución de scripts está deshabilitada", usar `npm.cmd`.

| Rol | Correo | Contraseña |
|-----|--------|------------|
| Administrador | admin@armadorpc.com | Admin12345 |
| Técnico | tecnico@armadorpc.com | Tecnico12345 |
| Usuario | demo@armadorpc.com | Demo12345 |

## Casos de prueba

| Prueba | Dato enviado | Resultado |
|--------|--------------|-----------|
| Cargar precio | Enlace `javascript:alert(1)` | `400` El enlace debe empezar con https:// |
| Cargar precio | Precio `-5` | `400` El precio debe ser mayor a 0 |
| Nuevo usuario | Contraseña `solotexto` | `400` La contraseña debe tener entre 8 y 72 caracteres, con letras y números |
| Nuevo usuario | Correo ya registrado | `409` Ya existe una cuenta con ese correo |
| Ruta `/api/admin` | Sin sesión | `401` |
| `/api/admin/usuarios` | Sesión de Técnico | `403` Tu rol no tiene permiso para esta acción |
| Eliminar rol | Técnico (rol del sistema) | `400` Los roles del sistema no se pueden eliminar |
| Flujo | El dueño intenta aprobar su armado | `403` |
| Flujo | Devolver sin motivo | `400` Escribe el motivo (mínimo 5 caracteres) |
| Flujo | Enviar → tomar → devolver → editar → reenviar → aprobar | Aprobado, 6 pasos en el historial |
| Nuevo componente | Placa madre sin datos técnicos | `400` Falta: Zócalo. Falta: Tipo de memoria. Falta: Formato |
| Eliminar componente | Usado en un armado | `400` No se puede eliminar: está en 1 armado(s) guardado(s) |
| Publicar armado | Fuente 500 W1 con 3 reportes | Recomienda Corsair CX650M (2 votos, +$25, 650 W) |

## Despliegue en Render

1. Subir el proyecto a GitHub.
2. En Render: **New → Blueprint** y elegir el repositorio (lee el `render.yaml`).
3. Build command: `npm install --include=dev && npm install --include=dev --prefix backend && npm install --include=dev --prefix frontend && npm run build`
4. Start command: `npm start`
5. Plan Free → **Deploy**.

El backend sirve también el frontend compilado, así que todo queda en una sola dirección. Render genera `JWT_SECRETO` solo. En el plan Free la base vuelve a los datos de prueba cada vez que el servicio se reinicia, y la primera visita tarda porque el servicio se duerme.

Comprobación: `https://armadorpc.onrender.com/api/inicio` debe responder JSON.
