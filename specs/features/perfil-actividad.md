# Feature: Perfil y Actividad

- **Estado:** Implementada en dev · verificar criterios en cada entrega
- **Rama Spec:** `spec/perfil-actividad`
- **Ramas de Implementación:** `feat/front-perfil-actividad`
- **Autor(es):** Equipo Frontend (Parte B)
- **Revisores (Back + Front):** Equipo TajamarConnect

---

## 1. Objetivo y Contexto
Permitir al usuario autenticado consultar y actualizar su perfil dentro del campus (datos de curso, contadores de participación, observaciones personales y vehículo) así como revisar su historial personal de actividad filtrado por categoría (`event`, `ride`, `profile`) con navegación directa hacia Eventos y Viajes.

## 2. Alcance
### Incluye
- Vista **Mi perfil** (`PerfilView.tsx`):
  - Consulta del perfil completo del usuario autenticado (`Perfil_Get`).
  - Visualización de datos de usuario (nombre, apellidos, correo, rol, curso, iniciales), contadores de actividad (`PerfilContadoresDto`), observaciones y vehículo.
  - Edición y guardado de `observaciones` (máx. 500 caracteres) y `vehiculo` (máx. 150 caracteres) mediante `Perfil_Update`.
- Vista **Mi actividad** con dos listas antes del historial, «Mis eventos» y «Mis viajes». Permitir consultar próximas fechas y anteriores, abrir cada detalle y ampliar listas largas. Cada lista tendrá estados independientes de carga, error con reintento y ausencia de resultados.
- Vista **Actividad reciente** (`ActividadView.tsx`):
  - Consulta del historial personal (`Actividad_List`) con filtro opcional por `categoria` (`event` | `ride` | `profile`).
  - Listado cronológico de ítems (`HistorialActividadDto`) con estado (`etiquetaEstado`, `tono`), detalle y fecha.
  - Acciones de navegación rápida hacia las pestañas de Eventos (`onNavigateToEvents`) y Viajes (`onNavigateToRides`).

### No incluye (Fuera de alcance)
- Cambio de curso, rol, correo o contraseña desde el perfil.
- Edición o eliminación manual de registros del historial de actividad.
- Creación de nuevos endpoints o modificación de `specs/openapi/api.yaml`.

---

## 3. Reglas de Negocio y Validaciones
1. **Autenticación obligatoria:** Tanto `/api/perfil` como `/api/actividad` requieren token Bearer válido; ante `401`, el cliente HTTP gestiona la sesión según `login.md`.
2. **Validación de longitudes en Perfil:**
   - `observaciones`: opcional (`nullable: true`), máximo `500` caracteres.
   - `vehiculo`: opcional (`nullable: true`), máximo `150` caracteres.
3. **Filtrado en Actividad:**
   - Sin filtro (`categoria` omitido), `Actividad_List` devuelve toda la actividad del usuario.
   - Con filtro, `categoria` debe ser uno de los valores de `ActividadCategoria`: `event`, `ride` o `profile`.
4. **Manejo de errores:** Los errores HTTP (`400`, `401`, etc.) se muestran de forma legible usando `ProblemDetails` devuelto por `http-client.ts`.

---

### Inscripciones y viajes en Actividad

- Identificar la matrícula activa con idCursosUsuarios. Consultar Eventos_List sin limitar por mes. Incluir eventos y hackathons si asistentes contiene la matrícula, independientemente de quién organiza. Mostrar título, ubicación, fecha y hora.
- Consultar Trayectos_List con mios=true. Incluir al conductor y al pasajero con solicitud aceptada o pendiente para esa matrícula. Diferenciar «Conductor», «Plaza confirmada» y «Pendiente de aprobación». Excluir solicitudes retiradas o rechazadas. Mostrar cada fecha de una serie, el recorrido, la salida y la vuelta si existe.
- Ordenar por próxima salida o inicio. Mantener en próximos hasta el fin del evento o la vuelta cuando consten. Para anteriores usar orden inverso. Conservar los filtros del historial independientes de las inscripciones. Al responder desde notificaciones o volver a entrar, refrescar la participación.

## 4. Contrato API (Referencia a `specs/openapi/api.yaml`)

| Método | Ruta | `operationId` | Códigos HTTP | Notas |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/perfil` | `Perfil_Get` | `200`, `401` | Devuelve `PerfilCompletoDto` (`usuario` + `contadores`). |
| `PUT` | `/api/perfil` | `Perfil_Update` | `200`, `400`, `401` | Recibe `UpdatePerfilRequestDto` (`observaciones`, `vehiculo`) y devuelve `PerfilCompletoDto`. |
| `GET` | `/api/actividad` | `Actividad_List` | `200`, `401` | Query opcional `categoria` (`ActividadCategoria`). Devuelve `HistorialActividadDto[]`. |

---

## 5. Impacto en Dominio / Base de Datos (`specs/domain/entities.md`)
- Sin cambios de esquema. Se reutilizan las relaciones de asistencia, conducción y solicitudes de plaza.

---

## 6. Requisitos de UI / UX (Frontend)
- **Componentes afectados:**
  - `frontend/src/components/PerfilView.tsx`
  - `frontend/src/components/ActividadView.tsx`
- **Estados obligatorios:**
  - *Loading*: indicador de carga inicial mientras se resuelven `perfilGet` o `actividadList`, y estado de guardado mientras se ejecuta `perfilUpdate`.
  - *Empty*: mensaje informativo cuando no hay registros de actividad (global o para la categoría filtrada).
  - *Success*: feedback visual al guardar cambios en el perfil.
  - *Error*: mensaje de error claro con opción de reintentar si falla la carga o el guardado.

---

## 7. Criterios de Aceptación (Verificables)
- [ ] **CA-1:** Dado un usuario autenticado, cuando accede a la pestaña **Perfil**, entonces ve sus datos de curso, contadores y campos editables de observaciones y vehículo cargados desde `Perfil_Get`.
- [ ] **CA-2:** Dado que el usuario edita `observaciones` (<= 500 chars) y/o `vehiculo` (<= 150 chars) y guarda, cuando `Perfil_Update` responde `200`, entonces se actualiza la vista con el `PerfilCompletoDto` devuelto y se muestra confirmación.
- [ ] **CA-3:** Dado un usuario autenticado, cuando accede a **Actividad**, entonces ve su historial desde `Actividad_List` y puede filtrar por Todas, Eventos (`event`), Viajes (`ride`) o Perfil (`profile`), además de navegar a Eventos o Viajes.
- [ ] **CA-4:** `npm run spec:lint` y `npm run verify` pasan sin errores.
- [ ] **CA-5:** Un evento con asistencia aparece y abre su detalle. Tras cancelar asistencia desaparece aunque permanezca el registro histórico.
- [ ] **CA-6:** Verificar solicitudes aceptadas, pendientes y rechazadas, así como trayectos propios y varias fechas de una serie. Abrir la salida elegida por idTrayecto.
- [ ] **CA-7:** Consultar fechas anteriores, filtrar el historial y reintentar un listado fallido sin perder el acceso a los demás. Comprobar navegación por teclado y en móvil.

## Moderación de perfiles

PROFESOR y ADMINISTRADOR pueden seleccionar una matrícula de Usuarios_List y editar observaciones y vehículo mediante Perfil_Moderate. Reutilizar límites y actualizar el perfil de esa matrícula sin cambiar la sesión propia, identidad, credenciales ni roles. Denegar a otros usuarios con 403. No se crean tablas ni se modifica el modelo de los DTO.
