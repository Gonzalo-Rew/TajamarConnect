# Feature 01: API Inicial Campus TajamarConnect

- **Estado:** Implementada en dev · verificar criterios en cada entrega
- **Rama Spec:** `spec/initial-api`
- **Ramas de Implementación:** `feat/back-initial-api` · `feat/front-initial-api`
- **Autor(es):** Equipo TajamarConnect
- **Revisores (Back + Front):** Equipo Back, Equipo Front

---

## 1. Objetivo y Contexto
Exponer la API HTTP inicial de **TajamarConnect** sobre la base de datos SQL Server institucional (`AZURETAJAMAR`), cubriendo:
1. Autenticación delegada contra el portal institucional (`https://apicharlasalumnostajamartesting2026.azurewebsites.net/api/Auth/Login`) y rehidratación de sesión.
2. Listado de usuarios del curso activo y perfil satélite estudiantil (`PERFILES_CAMPUS`).
3. Categorías, eventos abiertos, hackathons y control de asistencia.
4. Equipos de hackathon, uniones directas, invitaciones y transferencia de liderazgo (`IDOWNER`).
5. Viajes compartidos (`TRAYECTOS`) y gestión de solicitudes de plaza (`SOLICITUDES_TRAYECTO`).
6. Bandeja de notificaciones (`NOTIFICACIONES`) e historial personal de actividad (`HISTORIAL_ACTIVIDAD`).

## 2. Alcance
### Incluye
- Los 31 endpoints documentados en `ENDPOINTS_README.md` y especificados en `specs/openapi/api.yaml`.
- Mapeo completo de las 15 entidades registradas en `specs/domain/entities.md`.

### No incluye (Fuera de alcance)
- Alta/registro de usuarios nuevos ni modificación de tablas institucionales (`USUARIOSTAJAMAR`, `ROLESCHARLASTAJAMAR`, `CURSOSTAJAMAR`, `CURSOSUSUARIOSTAJAMAR`).
- Recreación de esquema mediante migraciones o `EnsureCreated` (la base de datos ya existe).

---

## 3. Reglas de Negocio y Validaciones
1. **Autenticación (`POST /api/auth/login`):** Reenvía las credenciales (`email`/`userName` y `password`) al endpoint institucional `https://apicharlasalumnostajamartesting2026.azurewebsites.net/api/Auth/Login`, verifica que el usuario tenga `ESTADO = 1` en `USUARIOSTAJAMAR`, resuelve su `IDCURSOSUSUARIOS` del curso con `ACTIVO = 1` y devuelve el token JWT junto con el perfil hidratado.
2. **Perfil satélite (`PUT /api/perfil`):** Realiza UPSERT sobre `PERFILES_CAMPUS` (`OBSERVACIONES`, `VEHICULO`) para el `IDCURSOSUSUARIOS` autenticado sin modificar tablas base del campus y registra el cambio en `HISTORIAL_ACTIVIDAD` (`CATEGORIA = 'profile'`).
3. **Eventos y Hackathons (`POST /api/eventos`, `PUT /api/eventos/{idEvento}`, `DELETE /api/eventos/{idEvento}`):**
   - Si se indica `FECHA_HORA_FIN`, debe cumplirse `FECHA_HORA_FIN > FECHA_HORA`.
   - En eventos de tipo `'evento'`, se asocian `categoriaIds[]` en `EVENTO_CATEGORIA` y `MAX_POR_GRUPO` es `null`.
   - En eventos de tipo `'hackathon'`, `MAX_POR_GRUPO >= 2` y no se asocian categorías.
   - Al crear un evento se asigna `IDORGANIZADOR = IDCURSOSUSUARIOS` sin insertar al creador en `EVENTO_ASISTENTES`. El organizador conserva sus permisos y participa por las mismas vías que los demás usuarios.
   - Solo `IDORGANIZADOR` o un usuario con rol `ADMINISTRADOR` o `PROFESOR` pueden editar o eliminar un evento. Al editar o eliminar se emite notificación `event_update` (`MODO_INTERACCION = 'simple'`) a los asistentes inscritos; al eliminar se borran en transacción los registros hijos y se eliminan los trayectos vinculados y sus solicitudes.
4. **Asistencia (`POST` / `DELETE /api/eventos/{idEvento}/asistencia`):**
   - Inscripción única por `(IDEVENTO, IDCURSOSUSUARIOS)`.
   - En hackathons (`TIPO='hackathon'`), la inscripción directa por `POST /api/eventos/{idEvento}/asistencia` se rechaza con `409 Conflict`; la asistencia se obtiene exclusivamente al crear o unirse a un equipo (los endpoints `Equipos_*` aseguran la fila en `EVENTO_ASISTENTES`).
   - Cancelar asistencia devuelve `409 Conflict` si el usuario es `IDOWNER` de un equipo en ese hackathon; si es miembro no-owner, se le retira también del equipo.
5. **Equipos de Hackathon (`/api/eventos/{idEvento}/equipos/...`):**
   - Un usuario solo puede estar `'confirmado'` en un equipo por hackathon.
   - Al crear equipo, el creador queda como `IDOWNER` y miembro `'confirmado'`; `invitedIds[]` se insertan como `'pendiente'` respetando `MAX_MIEMBROS` y reciben notificación `team_invite` (`MODO_INTERACCION = 'interactiva'`).
   - Unirse a un equipo (`Equipos_Join`) requiere una invitación pendiente del usuario en ese equipo; si no existe, devuelve `409 Conflict`. No existe alta libre en equipos.
   - El responsable o un moderador puede editar el equipo, eliminarlo, retirar invitaciones pendientes o transferir `IDOWNER` a otro miembro `'confirmado'`.
   - Al eliminar un equipo, se notifica con `team_update` (`ESTADO = 'info'`, `MODO_INTERACCION = 'simple'`) a todos los miembros confirmados y pendientes distintos del owner, indicando que el equipo fue eliminado; las notificaciones/invitaciones pendientes del equipo se desactivan y se desvincula `IDEQUIPO`.
   - El `IDOWNER` no puede salir del equipo sin antes transferir el rol o eliminar el equipo (`409 Conflict`).
6. **Viajes Compartidos (`/api/trayectos/...`):**
   - Si `TIENE_VUELTA = 1`, `FECHA_HORA_VUELTA` es obligatoria y `> FECHA_HORA`.
   - El conductor o un moderador puede editar, eliminar o responder solicitudes (`aceptada` / `rechazada`), validando que `PLAZAS_TOTALES` no sea menor que las solicitudes aceptadas.
   - El conductor no puede solicitar plaza en su propio trayecto ni duplicar solicitudes (`UNIQUE (IDTRAYECTO, IDPASAJERO)`).
7. **Notificaciones e Historial (`/api/notificaciones/...`, `/api/actividad`):**
   - Filtradas siempre por el `IDCURSOSUSUARIOS` del usuario autenticado (`IDCURSOSUSUARIOS_DESTINO` en `NOTIFICACIONES`, `IDCURSOSUSUARIOS` en `HISTORIAL_ACTIVIDAD`).
   - `Notificaciones_DeleteAll` (`DELETE /api/notificaciones`) elimina todas las notificaciones del usuario autenticado y devuelve `204`; no afecta a otros usuarios ni a la participación.

---

## 4. Contrato API (Referencia a `specs/openapi/api.yaml`)

| Método | Ruta | `operationId` | Códigos HTTP |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | `Auth_Login` | `200`, `400`, `401` |
| `POST` | `/api/auth/logout` | `Auth_Logout` | `200` |
| `GET` | `/api/auth/me` | `Auth_Me` | `200`, `401` |
| `GET` | `/api/usuarios` | `Usuarios_List` | `200`, `401` |
| `GET` | `/api/perfil` | `Perfil_Get` | `200`, `401` |
| `PUT` | `/api/perfil` | `Perfil_Update` | `200`, `400`, `401` |
| `GET` | `/api/categorias` | `Categorias_List` | `200` |
| `GET` | `/api/eventos` | `Eventos_List` | `200` |
| `POST` | `/api/eventos` | `Eventos_Create` | `201`, `400`, `401` |
| `GET` | `/api/eventos/{idEvento}` | `Eventos_GetById` | `200`, `404` |
| `PUT` | `/api/eventos/{idEvento}` | `Eventos_Update` | `200`, `400`, `401`, `403`, `404` |
| `DELETE` | `/api/eventos/{idEvento}` | `Eventos_Delete` | `204`, `401`, `403`, `404` |
| `POST` | `/api/eventos/{idEvento}/asistencia` | `Eventos_Attend` | `200`, `401`, `404`, `409` |
| `DELETE` | `/api/eventos/{idEvento}/asistencia` | `Eventos_CancelAttendance` | `204`, `401`, `404`, `409` |
| `POST` | `/api/eventos/{idEvento}/equipos` | `Equipos_Create` | `201`, `400`, `401`, `404`, `409` |
| `PUT` | `/api/eventos/{idEvento}/equipos/{idEquipo}` | `Equipos_Update` | `200`, `400`, `401`, `403`, `404`, `409` |
| `DELETE` | `/api/eventos/{idEvento}/equipos/{idEquipo}` | `Equipos_Delete` | `204`, `401`, `403`, `404` |
| `POST` | `/api/eventos/{idEvento}/equipos/{idEquipo}/unirse` | `Equipos_Join` | `200`, `401`, `404`, `409` |
| `DELETE` | `/api/eventos/{idEvento}/equipos/{idEquipo}/salir` | `Equipos_Leave` | `204`, `401`, `404`, `409` |
| `POST` | `/api/eventos/{idEvento}/equipos/{idEquipo}/invitaciones/responder` | `Equipos_RespondInvitation` | `200`, `400`, `401`, `404`, `409` |
| `DELETE` | `/api/eventos/{idEvento}/equipos/{idEquipo}/invitaciones/{idCursosUsuarios}` | `Equipos_CancelInvitation` | `204`, `401`, `403`, `404` |
| `PATCH` | `/api/eventos/{idEvento}/equipos/{idEquipo}/owner` | `Equipos_TransferOwner` | `200`, `400`, `401`, `403`, `404` |
| `GET` | `/api/trayectos` | `Trayectos_List` | `200` |
| `POST` | `/api/trayectos` | `Trayectos_Create` | `201`, `400`, `401` |
| `GET` | `/api/trayectos/{idTrayecto}` | `Trayectos_GetById` | `200`, `404` |
| `PUT` | `/api/trayectos/{idTrayecto}` | `Trayectos_Update` | `200`, `400`, `401`, `403`, `404`, `409` |
| `DELETE` | `/api/trayectos/{idTrayecto}` | `Trayectos_Delete` | `204`, `401`, `403`, `404` |
| `POST` | `/api/trayectos/{idTrayecto}/solicitudes` | `Trayectos_CreateSolicitud` | `201`, `400`, `401`, `404`, `409` |
| `DELETE` | `/api/trayectos/{idTrayecto}/solicitudes/mia` | `Trayectos_CancelMySolicitud` | `204`, `401`, `404` |
| `PATCH` | `/api/trayectos/{idTrayecto}/solicitudes/{idSolicitud}` | `Trayectos_RespondSolicitud` | `200`, `400`, `401`, `403`, `404`, `409` |
| `GET` | `/api/notificaciones` | `Notificaciones_List` | `200`, `401` |
| `PATCH` | `/api/notificaciones/{idNotificacion}/leida` | `Notificaciones_MarkRead` | `200`, `401`, `404` |
| `PATCH` | `/api/notificaciones/leer-todas` | `Notificaciones_MarkAllRead` | `200`, `401` |
| `DELETE` | `/api/notificaciones/{idNotificacion}` | `Notificaciones_Delete` | `204`, `401`, `404` |
| `DELETE` | `/api/notificaciones` | `Notificaciones_DeleteAll` | `204`, `401` |
| `GET` | `/api/actividad` | `Actividad_List` | `200`, `401` |

---

## 5. Impacto en Dominio / Base de Datos (`specs/domain/entities.md`)
- Tablas mapeadas contra la base de datos existente `AZURETAJAMAR`: `USUARIOSTAJAMAR`, `ROLESCHARLASTAJAMAR`, `CURSOSTAJAMAR`, `CURSOSUSUARIOSTAJAMAR`, `PERFILES_CAMPUS`, `CATEGORIA`, `EVENTOS`, `EVENTO_CATEGORIA`, `EVENTO_ASISTENTES`, `EQUIPOS_HACKATHON`, `MIEMBROS_EQUIPO_HACKATHON`, `TRAYECTOS`, `SOLICITUDES_TRAYECTO`, `NOTIFICACIONES`, `HISTORIAL_ACTIVIDAD`.

---

## 6. Requisitos de UI / UX (Frontend)
- Consumo exclusivo mediante el cliente generado por Orval en `frontend/src/api/generated/`.

---

## 7. Criterios de Aceptación (Verificables)
- [x] **CA-1:** `AppDbContext` y las 15 entidades están generados desde la BD existente sin `EnsureCreated` ni migraciones destructivas.
- [x] **CA-2:** Todos los controladores heredan de las clases `*ControllerBase` generadas por NSwag en `Generated/ApiContracts.g.cs` y devuelven los DTOs generados.
- [x] **CA-3:** `npm run spec:lint` y `npm run verify` pasan con 0 errores.

## Moderación y solicitudes de equipo

PROFESOR y ADMINISTRADOR son roles institucionales de moderación. Validar en servidor en cada operación. Pueden editar o eliminar eventos, viajes y equipos, gestionar sus miembros, invitaciones, responsable y resolver solicitudes de equipo y viaje. Mantener las mismas reglas de aforo e identidad. No suplantar al titular, modificar roles ni leer bandejas ajenas. La asistencia, pertenencia y reserva propia siguen siendo personales. Ver también las fichas de eventos, viajes, perfil y notificaciones.

## Comprobación de disponibilidad

GET /api/health sin sesión comprueba la conexión de EF Core a SQL Server, sin escribir datos ni consultar el portal. Devuelve 200 y database=connected si hay conexión, o 503 y database=unavailable en caso contrario. No mostrar credenciales, servidor, excepciones ni detalles internos. No garantiza que existan todas las tablas o que funcione el login.
