# Feature 04: Eventos, hackathons y equipos

- **Estado:** Implementada en dev · verificar criterios en cada entrega
- **Rama Spec:** `spec/eventos`
- **Rama de Implementación:** `feat/front-eventos`
- **Autor(es):** Equipo Frontend TajamarConnect

---

## 1. Objetivo y Contexto

Implementar la pantalla principal de TajamarConnect a partir de `campushub-tech/src/components/EventosView.tsx`, adaptada al contrato real. Incluye tanto **eventos abiertos** como **hackathons** (también su creación/edición, tal como en la carpeta de muestra) y la gestión completa de **equipos de hackathon** en la misma feature/PR.

## 2. Alcance

### Incluye
- Calendario mensual y listado cronológico, con conmutador de vista.
- Filtros por tipo (`all | evento | hackathon`) y por categoría activa.
- Crear, editar y eliminar eventos/hackathons con validación de fechas y reglas del tipo:
  - `tipo: 'evento'` → categorías (`categoriaIds[]`), sin `maxPorGrupo`.
  - `tipo: 'hackathon'` → `maxPorGrupo >= 2`, sin categorías.
- Detalle lateral del evento seleccionado: descripción, fecha/hora, ubicación, organizador, asistentes, categorías y trayectos vinculados.
- Inscripción/cancelación de asistencia (`POST`/`DELETE /api/eventos/{idEvento}/asistencia`) solo para **eventos abiertos**; en **hackathons** la asistencia se obtiene exclusivamente al crear o unirse a un equipo.
- Equipos de hackathon en el mismo detalle:
  - Crear/editar/eliminar equipo (`nombre`, `ideaProyecto`, `maxMiembros`, invitados).
  - Aceptar invitación pendiente y salir del equipo; no existe unión directa sin invitación.
  - Responder invitación pendiente (`accepted`/`declined`).
  - Cancelar invitación pendiente (owner).
  - Transferir liderazgo (`IDOWNER`) a otro miembro confirmado.
- Enlace a Viajes (`onNavigateToRides(idEvento?)`).
- Estados loading, empty y error con mensajes del `ProblemDetailsDto`.

### No incluye (Fuera de alcance)
- Implementación de Viajes/Perfil/Actividad/Notificaciones (quedan como *stubs*).
- Alta rápida de alumnos, cuentas demo ni `/api/demo/*`.
- Modificación del contrato OpenAPI ni del backend.

## 3. Contrato API (Referencia a `specs/openapi/api.yaml`)

| Operación | Uso |
| :--- | :--- |
| `Eventos_List` | Listado con filtros `mes`, `anio`, `tipo`. |
| `Eventos_Create`, `Eventos_Update`, `Eventos_Delete` | CRUD de eventos y hackathons. |
| `Eventos_GetById` | Detalle con `trayectos`. |
| `Eventos_Attend`, `Eventos_CancelAttendance` | Asistencia. |
| `Categorias_List` | Categorías activas para filtros y formulario. |
| `Usuarios_List` | Usuarios del curso activo para invitar a equipos. |
| `Equipos_*` | Create/Update/Delete/Join/Leave/RespondInvitation/CancelInvitation/TransferOwner. |

Todas las operaciones se invocan mediante el cliente generado por Orval en `frontend/src/api/generated/` y el mutator `frontend/src/api/http-client.ts`.

## 4. Reglas de Negocio / UI

1. Publicar un evento abierto o hackathon no inscribe al organizador. Conserva los permisos de edición y eliminación. Para asistir debe apuntarse expresamente en un evento abierto o participar en un equipo en un hackathon. No modificar inscripciones existentes.
2. Solo el organizador del evento (`idOrganizador === idCursosUsuarios`) o un moderador (PROFESOR o ADMINISTRADOR) ve editar/eliminar.
3. Al cambiar el tipo a hackathon se limpian las categorías y se exige `maxPorGrupo >= 2`; al cambiar a evento se limpia `maxPorGrupo`.
4. Un usuario no puede cancelar asistencia si es `IDOWNER` de un equipo en ese hackathon: el botón se deshabilita con texto explicativo (el backend devolvería `409`).
5. En equipos: el owner no puede salir sin transferir o eliminar; el frontend deshabilita “Salir” para él y ofrece “Transferir liderazgo”.
6. Los formularios no envían campos inexistentes: se usan exactamente los DTOs generados (`CreateEventoRequestDto`, `UpdateEventoRequestDto`, `CreateEquipoHackathonRequestDto`, `UpdateEquipoHackathonRequestDto`, etc.).
7. Las fechas se envían como ISO local (`YYYY-MM-DDTHH:mm:ss`); `fechaHoraFin` debe ser posterior a `fechaHora`.
8. En hackathons **no existe botón de apuntarse directo**: el alta de asistencia se produce al crear un equipo o al unirse/aceptar invitación de uno. Si se intenta `POST /api/eventos/{idEvento}/asistencia` sobre un hackathon, el backend responde `409 Conflict`.
9. Tras publicar un hackathon se muestra el diálogo **“¿Quieres crear tu grupo de hackathon ahora?”** con dos acciones: **“Crear equipo ahora”** (abre el formulario de creación de equipo) y **“Más tarde”**, replicando `campushub-tech`.
10. La cancelación de asistencia en eventos abiertos se presenta como acción explícita **“Cancelar mi asistencia”** (no un toggle “Apuntado”) y solicita confirmación antes de desapuntarse. Para cancelar asistencia y eliminar eventos, usar diálogos de la aplicación con el título del evento, sin confirmaciones nativas. Cerrar o volver atrás no envía la operación.
11. Un usuario solo puede unirse a un equipo de hackathon si tiene una **invitación pendiente** en ese equipo. No se muestra un botón “Unirme” abierto; si se llama a `Equipos_Join` sin invitación, el backend responde `409 Conflict`.
12. En el formulario de crear/editar equipo, los usuarios que ya están confirmados en otro equipo del mismo hackathon aparecen con el checkbox deshabilitado y la etiqueta **“En otro equipo”** (mismo estilo que “Confirmado” o “Invitado”).
13. Al eliminar un equipo, el backend envía una notificación `team_update` (`ESTADO = 'info'`, `MODO_INTERACCION = 'simple'`) a todos los miembros del equipo (confirmados y pendientes, excluido el owner que lo elimina) indicando que el equipo fue eliminado, y desactiva sus invitaciones pendientes.

## 5. Criterios de Aceptación (Verificables)

- [ ] CA-1: Se pueden crear eventos abiertos con categorías y hackathones con `maxPorGrupo >= 2`, como en la muestra.
- [ ] CA-2: El calendario y el listado muestran los eventos devueltos por la API, con filtros por tipo/categoría y selección de día.
- [ ] CA-3: El detalle muestra asistentes, categorías, trayectos vinculados y equipos del hackathon.
- [ ] CA-4: Inscribirse/cancelar asistencia funciona y respeta el bloqueo al owner de equipo.
- [ ] CA-5: Crear/editar/eliminar equipo, aceptar/rechazar invitación, salir, cancelar invitación y transferir owner funcionan con los endpoints existentes; no se puede unir libremente a un equipo sin invitación.
- [ ] CA-6: Errores del backend se muestran en el formulario/cabecera correspondiente sin usar `any` ni silenciamientos de TS.
- [ ] CA-7: `npm run verify` pasa y no se modifican `specs/openapi/api.yaml` ni archivos generados.
- [ ] CA-8: En un hackathon no se muestra “Apuntarme”; la única vía de asistencia es crear o unirse a un equipo, y `POST /api/eventos/{idEvento}/asistencia` devuelve `409`.
- [ ] CA-9: Al crear un hackathon aparece el diálogo “¿Quieres crear tu grupo de hackathon ahora?” y “Crear equipo ahora” abre inmediatamente el formulario del hackathon recién creado, sin seleccionar el día. No volver a abrirlo al navegar, cerrar o elegir “Más tarde”.
- [ ] CA-10: En eventos abiertos, desapuntarse usa una acción explícita “Cancelar mi asistencia” con confirmación. Comprobar también la confirmación de eliminación desde la lista y el detalle.
- [ ] CA-11: Tras publicar, la respuesta y el detalle recargado muestran al organizador sin asistencia. Verificar la inscripción posterior explícita para ambos tipos.
- [ ] CA-12: En el formulario de equipo, un usuario confirmado en otro equipo del hackathon sale deshabilitado con la etiqueta “En otro equipo”; el botón “Unirme” abierto no existe para usuarios sin invitación.
- [ ] CA-13: Al eliminar un equipo, todos sus miembros (confirmados y pendientes, salvo el owner) reciben una notificación de equipo eliminado.

## Periodo del listado

- Seleccionar esta semana (lunes a domingo), este mes o todas las fechas (predeterminado). Mostrar por defecto solo elementos vigentes mediante «Ocultar pasados», desactivable. El calendario de eventos queda al margen de ambos filtros.
- Comparar el inicio con el intervalo en hora local del campus. Considerar pasado tras la fecha final o vuelta, usando el inicio cuando no haya fin. Combinar con los demás filtros y comprobar cambios de mes y semana.

## Solicitudes y moderación

- Ofrecer «Solicitar unirme» por equipo con plaza si el usuario no está confirmado en ningún equipo del evento ni invitado a ese equipo. La solicitud no reserva plaza. Mantener invitaciones y Equipos_Join sin alta libre.
- El responsable recibe aviso interactivo. Puede aceptar o rechazar desde la campana o la ficha. Los moderadores también pueden resolver desde la ficha. El solicitante ve su estado pendiente y recibe el resultado. Revalidar evento, pertenencia única, aforo y vigencia al aceptar. Confirmar miembro y asistencia juntos, cerrar el resto de solicitudes e invitaciones incompatibles. Al transferir responsable redirigir las solicitudes. Desactivar las pendientes al borrar el equipo.
- Comprobar duplicados y respuestas obsoletas (409), falta de permisos (403), ausencia de recurso (404) y sesión (401). El listado de solicitudes pendientes solo expone las propias, las del equipo gestionado o todas las del evento para moderación.
- Los moderadores pueden gestionar equipos ajenos. El diálogo de borrado del evento advierte que se eliminarán sus viajes y solicitudes. En la misma transacción desactivar y desvincular avisos relacionados, notificar a conductores y pasajeros pendientes o aceptados y eliminar los trayectos del evento. Comprobar que sobreviven viajes sin vínculo y de otros eventos.

## Histórico de solo lectura

- Un evento finaliza al alcanzar fechaHoraFin o, si no existe, fechaHora. Cada salida finaliza en fechaHoraVuelta cuando tiene vuelta, y en fechaHora en otro caso. La regla es independiente de los filtros y del calendario.
- Conservar la consulta de detalles, mapa e historial. Bloquear altas y bajas de asistencia, equipos, solicitudes, invitaciones, cambios de responsable y reservas, incluidas las respuestas desde la bandeja. Los avisos vencidos se muestran informativos y se excluyen de pendientes. Las demás fechas vigentes de una serie siguen disponibles.
- Bloquear también la edición y el borrado, salvo para PROFESOR y ADMINISTRADOR. La edición de equipos finalizados no cambia miembros ni invitados. No crear viajes vinculados a un evento terminado ni vincularle otros viajes. Mantener el borrado en cascada de eventos.
- Verificar en servidor el estado persistido antes de modificarlo y devolver 409 para operaciones vencidas, incluso si se abrió el formulario antes del cierre. Probar como participante, responsable y moderador.
