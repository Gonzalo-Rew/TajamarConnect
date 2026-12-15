# Feature 04: Eventos, hackathons y equipos

- **Estado:** En Revisión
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
- Inscripción/cancelación de asistencia (`POST`/`DELETE /api/eventos/{idEvento}/asistencia`).
- Equipos de hackathon en el mismo detalle:
  - Crear/editar/eliminar equipo (`nombre`, `ideaProyecto`, `maxMiembros`, invitados).
  - Unirse/salir.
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

1. El creador queda inscrito automáticamente como asistente (regla del backend); el frontend no envía `asistentes`.
2. Solo el organizador del evento (`idOrganizador === idCursosUsuarios`) o un administrador (`role === 'ADMINISTRADOR'`) ve editar/eliminar.
3. Al cambiar el tipo a hackathon se limpian las categorías y se exige `maxPorGrupo >= 2`; al cambiar a evento se limpia `maxPorGrupo`.
4. Un usuario no puede cancelar asistencia si es `IDOWNER` de un equipo en ese hackathon: el botón se deshabilita con texto explicativo (el backend devolvería `409`).
5. En equipos: el owner no puede salir sin transferir o eliminar; el frontend deshabilita “Salir” para él y ofrece “Transferir liderazgo”.
6. Los formularios no envían campos inexistentes: se usan exactamente los DTOs generados (`CreateEventoRequestDto`, `UpdateEventoRequestDto`, `CreateEquipoHackathonRequestDto`, `UpdateEquipoHackathonRequestDto`, etc.).
7. Las fechas se envían como ISO local (`YYYY-MM-DDTHH:mm:ss`); `fechaHoraFin` debe ser posterior a `fechaHora`.

## 5. Criterios de Aceptación (Verificables)

- [ ] CA-1: Se pueden crear eventos abiertos con categorías y hackathones con `maxPorGrupo >= 2`, como en la muestra.
- [ ] CA-2: El calendario y el listado muestran los eventos devueltos por la API, con filtros por tipo/categoría y selección de día.
- [ ] CA-3: El detalle muestra asistentes, categorías, trayectos vinculados y equipos del hackathon.
- [ ] CA-4: Inscribirse/cancelar asistencia funciona y respeta el bloqueo al owner de equipo.
- [ ] CA-5: Crear/editar/eliminar equipo, unirse/salir, invitar/respond/cancelar y transferir owner funcionan con los endpoints existentes.
- [ ] CA-6: Errores del backend se muestran en el formulario/cabecera correspondiente sin usar `any` ni silenciamientos de TS.
- [ ] CA-7: `npm run verify` pasa y no se modifican `specs/openapi/api.yaml` ni archivos generados.
