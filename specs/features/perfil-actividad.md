# Feature: Perfil y Actividad

- **Estado:** En Revisión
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

## 4. Contrato API (Referencia a `specs/openapi/api.yaml`)

| Método | Ruta | `operationId` | Códigos HTTP | Notas |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/perfil` | `Perfil_Get` | `200`, `401` | Devuelve `PerfilCompletoDto` (`usuario` + `contadores`). |
| `PUT` | `/api/perfil` | `Perfil_Update` | `200`, `400`, `401` | Recibe `UpdatePerfilRequestDto` (`observaciones`, `vehiculo`) y devuelve `PerfilCompletoDto`. |
| `GET` | `/api/actividad` | `Actividad_List` | `200`, `401` | Query opcional `categoria` (`ActividadCategoria`). Devuelve `HistorialActividadDto[]`. |

---

## 5. Impacto en Dominio / Base de Datos (`specs/domain/entities.md`)
- **Ninguno:** Se utilizan exclusivamente las tablas y contratos ya definidos en `specs/domain/entities.md` (`PERFILES_CAMPUS`, `HISTORIAL_ACTIVIDAD`, `CURSOS_USUARIOS`).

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
