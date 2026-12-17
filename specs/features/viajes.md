# Feature 05: Viajes compartidos (Trayectos)

- **Estado:** Implementada en dev · verificar criterios en cada entrega
- **Rama Spec:** `spec/viajes`
- **Rama de Implementación:** `feat/front-viajes`
- **Autor(es):** Equipo Frontend TajamarConnect

---

## 1. Objetivo y Contexto

Implementar la pantalla de **Viajes compartidos** (Trayectos) a partir de `campushub-tech/src/components/ViajesView.tsx` y `ViajesMap.tsx`, adaptada al contrato real de la API (`/api/trayectos/*`). Incluye listado con filtros, mapa geográfico interactivo, creación/edición/eliminación de trayectos, y gestión completa de solicitudes de plaza (pasajero solicita, conductor acepta/rechaza).

---

## 2. Alcance

### Incluye
- Listado de trayectos con filtros: **Todos**, **Con plazas**, **Dividir gastos**, **Ida y vuelta**, **Mis viajes**.
- Filtro por evento vinculado (select) y búsqueda textual (origen, destino, conductor, evento).
- Mapa de Tajamar con marcadores geográficos y selección de puntos reales.
- Selección de trayecto en lista ↔ highlight en mapa (bidireccional).
- Modal para **crear** y **editar** trayecto:
  - Origen y destino mediante Tajamar, búsqueda de dirección o selección en el mapa.
  - Fecha y hora de ida.
  - Opción **Incluye trayecto de vuelta** con fecha/hora de vuelta obligatoria y posterior a la ida.
  - Plazas totales (1–8).
  - Evento opcional. Sin evento, uno de los extremos debe ser Tajamar.
  - Opción **Dividir gastos** (solo informativo, la app no calcula importes).
  - Observaciones del conductor (textarea + sugerencias rápidas).
- Acciones según rol:
  - **Conductor**: editar, eliminar, ver solicitudes pendientes/aceptadas/rechazadas, aceptar o rechazar cada solicitud (validando plazas), ver observaciones del pasajero.
  - **Pasajero**: solicitar plaza, retirar solicitud, liberar plaza si ya fue aceptado, ver estado de su solicitud.
- Enlace a Eventos (`onNavigateToEvents`).
- Estados loading, empty y error con mensajes del `ProblemDetailsDto`.

### No incluye (Fuera de alcance)
- Cálculo o gestión de importes económicos (el campo `dividirGastos` es solo informativo).
- Notificaciones push ni tiempo real (polling manual o recarga tras mutaciones).
- Perfil, Actividad, Notificaciones (quedan como stubs).

---

## 3. Contrato API (Referencia a `specs/openapi/api.yaml`)

| Operación | Uso |
| :--- | :--- |
| `Ubicaciones_Search` | Buscar puntos públicos por texto tras confirmar la consulta. |
| `Trayectos_List` | Listado con filtros `disponibles`, `dividirGastos`, `mios`, `idEvento`, `q`. |
| `Trayectos_Create` | Publicar nuevo trayecto (conductor autenticado). |
| `Trayectos_GetById` | Detalle de un trayecto (para validaciones). |
| `Trayectos_Update` | Editar trayecto (conductor o moderador). |
| `Trayectos_Delete` | Eliminar trayecto (conductor o moderador). |
| `Trayectos_CreateSolicitud` | Solicitar plaza (pasajero). |
| `Trayectos_CancelMySolicitud` | Retirar propia solicitud. |
| `Trayectos_RespondSolicitud` | Aceptar/Rechazar solicitud (conductor o moderador). |
| `Eventos_List` | Cargar eventos para el select de "Evento relacionado" y filtro. |
| `Usuarios_List` | (Opcional) Para mostrar datos de conductor/pasajeros si no vienen en el DTO. |

Todas las operaciones se invocan mediante el cliente generado por Orval en `frontend/src/api/generated/` y el mutator `frontend/src/api/http-client.ts`.

---

## 4. Reglas de Negocio / UI

1. **Fechas**: Se envían/reciben como ISO local (`YYYY-MM-DDTHH:mm:ss`). `fechaHoraVuelta` obligatoria y `> fechaHora` cuando `tieneVuelta = true`.
2. **Plazas**: `plazasTotales` entre 1 y 8. Al editar, no se puede reducir por debajo de las solicitudes ya `aceptadas`.
3. **Conductor**: No puede solicitar plaza en su propio trayecto. Él y los moderadores ven editar/eliminar y panel de solicitudes.
4. **Pasajero**: Una sola solicitud por trayecto (`UNIQUE (IDTRAYECTO, IDPASAJERO)`). Si ya fue aceptada, el botón pasa a "Liberar plaza".
5. **Mapa**. Mostrar únicamente puntos confirmados. Ver la propuesta de la sección 9.
6. **Evento vinculado**: Opcional. Si se selecciona, el trayecto aparece en el detalle del evento (`EventoDetalleDto.trayectos`).
7. **Observaciones pasajero**: Vienen en `SolicitudTrayectoDto.observacionesPasajero` (desde `PERFILES_CAMPUS.OBSERVACIONES`) para que el conductor evalúe.
8. **Errores**: Se muestran en el formulario/cabecera correspondiente sin usar `any` ni silenciamientos de TS.

---

## 5. Tipos de Datos Frontend (Adaptación desde `campushub-tech/src/types/campus.ts`)

```typescript
// Mapeo directo desde DTOs generados (Orval)
type RideRequestStatus = 'pendiente' | 'aceptada' | 'rechazada';

interface RideRequest {
  id: string; // String(idSolicitud)
  idSolicitud: number;
  passengerId: string; // String(idPasajero)
  idUsuarioPasajero?: number | null;
  nombrePasajero: string;
  apellidosPasajero?: string | null;
  emailPasajero?: string | null;
  imagenPasajero?: string | null;
  observacionesPasajero?: string | null;
  estado: RideRequestStatus;
  fechaSolicitud: string; // ISO
  fechaRespuesta?: string | null; // ISO
}

interface RideTrip {
  id: string; // String(idTrayecto)
  idTrayecto: number;
  driverId: string; // String(idConductor)
  idUsuarioConductor?: number | null;
  nombreConductor: string;
  apellidosConductor?: string | null;
  emailConductor?: string | null;
  imagenConductor?: string | null;
  vehiculoConductor?: string | null;
  eventId?: string | null; // String(idEvento)
  eventTitle?: string | null;
  origen: string;
  destino: string;
  origenLatitud?: number | null;
  origenLongitud?: number | null;
  destinoLatitud?: number | null;
  destinoLongitud?: number | null;
  date: string; // YYYY-MM-DD (parte fecha de fechaHora)
  time: string; // HH:mm (parte hora de fechaHora)
  hasReturn: boolean;
  returnDate?: string; // YYYY-MM-DD
  returnTime?: string; // HH:mm
  totalSeats: number;
  splitExpenses: boolean;
  driverObservations: string;
  requests: RideRequest[];
}
```

> **Nota:** La conversión de `TrayectoDto` (API) a `RideTrip` (UI) se hace en un hook/adapter local. Los IDs numéricos del backend se convierten a `string` para claves React.

---

## 6. Componentes a Implementar

| Componente | Archivo | Descripción |
| :--- | :--- | :--- |
| `ViajesView` | `frontend/src/components/ViajesView.tsx` | Vista principal: toolbar, lista, modal, mapa. |
| `ViajesMap` | `frontend/src/components/ViajesMap.tsx` | Mapa geográfico interactivo. |
| `useViajes` | `frontend/src/hooks/useViajes.ts` | Hook de datos: carga trayectos, eventos, perfiles; expone mutaciones. |

---

## 7. Criterios de Aceptación (Verificables)

- [ ] **CA-1:** El listado muestra trayectos del backend con filtros funcionando (tipo, evento, búsqueda, "mis viajes").
- [ ] **CA-2:** El mapa muestra los extremos confirmados del viaje; clic en lista ↔ highlight en mapa y viceversa.
- [ ] **CA-3:** Crear trayecto válido (ida, ida+vuelta, con/sin evento, dividir gastos) persiste y aparece en lista.
- [ ] **CA-4:** Editar trayecto (conductor o moderador) actualiza y notifica; validación de plazas ≥ aceptadas.
- [ ] **CA-5:** Eliminar trayecto (conductor o moderador) borra y notifica a pasajeros.
- [ ] **CA-6:** Pasajero puede solicitar plaza, ver estado (pendiente/aceptada/rechazada), retirar o liberar.
- [ ] **CA-7:** Conductor ve solicitudes con observaciones del pasajero; puede aceptar (si hay plazas) o rechazar.
- [ ] **CA-8:** Navegación a Eventos (`onNavigateToEvents`) y filtro por evento funcionan.
- [ ] **CA-9:** `npm run verify` pasa (lint OpenAPI, codegen, build backend, typecheck+build frontend) sin modificar `specs/openapi/api.yaml` ni archivos generados.
- [ ] **CA-10:** Tipado estricto (`strict: true`, `noUncheckedIndexedAccess: true`), sin `any` ni `@ts-ignore`.

---

## 8. Referencia Visual (campushub-tech)

- `campushub-tech/src/components/ViajesView.tsx` — Lógica completa de vista, modal, filtros, acciones.
- `campushub-tech/src/components/ViajesMap.tsx` — Referencia de interacción para zoom y selección. La cartografía se sustituye según la sección 9.
- `campushub-tech/src/types/campus.ts` — Tipos `RideTrip`, `RideRequest`, `StudentProfile`, etc.
- Paleta y tema: oscuro `#0B1120`, slate/índigo, `lucide-react`, `font-display` (DM Sans).

---

## 9. Ubicaciones reales

### Viajes de Tajamar y viajes a eventos

- Usar Leaflet y OpenStreetMap. Centrar en [Tajamar, C/ Pío Felipe, 12, Madrid](https://www.tajamar.es/contacto/). La opción Tajamar usa el [portal 12 de la calle Pío Felipe según CartoCiudad](https://www.cartociudad.es/geocoder/api/geocoder/candidates?q=Calle%20Pio%20Felipe%2012%2C%20Madrid&limit=10), identificador municipal 13.PV.MUN_280790295025 (40.396916, -3.649841), sin identificarlo como puerta de recogida. Ofrecerlo inicialmente como destino y permitir invertir el sentido.
- Sin evento, un extremo debe coincidir con las coordenadas del centro redondeadas a seis decimales. El servidor normaliza su etiqueta a Tajamar. Escribir solo el nombre no acredita el punto. Con evento existente, ambos extremos son libres. Si el usuario quita el evento, validar de nuevo sin sobrescribir su selección.
- Exigir ambas ubicaciones completas en altas y al cambiar cualquier etiqueta, posición o vínculo en edición. Responder 400 si incumplen la regla. En edición, omitir un par conserva el anterior si la etiqueta no cambia. Al cambiar una etiqueta exigir su par explícito. Rechazar pares parciales. Durante la transición admitir altas antiguas sin ninguna coordenada. Publicar los clientes compatibles antes de activar la exigencia en servidor y marcar los cuatro campos como requeridos en OpenAPI en la siguiente revisión.
- La eliminación del evento borra también sus trayectos vinculados y sus solicitudes en la misma transacción. Los demás viajes permanecen intactos. Admitir cambios ajenos al recorrido en viajes desvinculados o históricos. Mostrar «Ubicación sin confirmar» para extremos sin coordenadas y omitir sus marcadores. Nunca inventar puntos.

### Selección y búsqueda

- Permitir elegir cada extremo por búsqueda explícita, clic en el mapa o coordenadas con etiqueta. Ofrecer uso por teclado. Mostrar nombre, municipio y posición cuando estén disponibles. Confirmar la selección e invalidar el punto al modificar el texto. Avisar de la visibilidad de los puntos y recomendar lugares públicos.
- Al abrir el mapa mostrar solo el marcador de Tajamar. Eliminar los puntos ficticios, las posiciones calculadas a partir del texto y la selección automática del primer viaje. Al elegir un trayecto mostrar solo sus extremos confirmados y Tajamar, sin duplicar marcadores coincidentes. Al borrar la selección volver al centro.
- En el formulario y el detalle permitir copiar la dirección o etiqueta y, por separado, las coordenadas en grados decimales. Ofrecer «Abrir en Google Maps» mediante [Maps URLs](https://developers.google.com/maps/documentation/urls/get-started) con https://www.google.com/maps/search/?api=1&query=LATITUD%2CLONGITUD y apertura en pestaña nueva sin enviar datos de pasajeros. Para direcciones antiguas sin posición ofrecer solo copia de texto. No abrir servicios externos automáticamente.
- Encuadrar los marcadores al seleccionar el viaje. Sin rutas, distancias ni tiempos. Mantener el listado y el formulario si fallan las teselas. Diferenciar cero resultados de errores y permitir reintentar o colocar un pin.
- Consultar GET /api/ubicaciones por Orval. Para bajo volumen usar [Nominatim público](https://operations.osmfoundation.org/policies/nominatim/) solo con búsquedas manuales de lugares públicos, nunca por pulsación. Avisar de no enviar datos personales. No reenviar usuarios, viajes ni ubicaciones guardadas. Evitar registrar q. Identificar la aplicación y contacto, cachear consultas repetidas y limitar globalmente a una petición por segundo entre todas las instancias. Proveedor configurable. Si se excede la capacidad, devolver 429 o desactivar búsqueda y mantener selección manual.
- Respetar la [política de teselas](https://operations.osmfoundation.org/policies/tiles/), atribución visible © OpenStreetMap contributors con enlace, caché HTTP, Referer y sin precarga masiva. Iconos locales. No se presupone disponibilidad garantizada ni se habilitan servicios de pago.

### Pruebas de aceptación adicionales

- [ ] CA-11. Crear Tajamar como origen y como destino sin evento. Rechazar dos puntos externos sin evento y un nombre Tajamar con coordenadas falsas.
- [ ] CA-12. Crear dos puntos externos con evento. Verificar lista, detalle y evento tras recargar desde otra sesión. Comprobar edición, cancelación, retirada del vínculo y eliminación del evento.
- [ ] CA-13. Probar direcciones ambiguas, cero resultados, 429, 503, pares incompletos, valores fuera de rango y viajes históricos. Ningún fallo produce marcadores ficticios.
- [ ] CA-14. Con idUsuario distinto de idCursosUsuarios, comprobar Mis viajes, edición, solicitudes y liberación de plaza usando idCursosUsuarios para identificar al conductor y al pasajero.
- [ ] CA-15. Ver solo Tajamar al inicio. Publicar un viaje con un punto real, recargar, seleccionarlo y verificar que Google Maps y las coordenadas copiadas coinciden con el punto guardado. Comprobar la copia de dirección y que al deseleccionar desaparecen los marcadores del viaje.

## Viajes recurrentes al centro

Como conductor quiero publicar de una vez los días que voy a Tajamar y poder cancelar una salida concreta sin afectar al resto.

### Publicación

- En «Publicar trayecto», para viajes sin evento, ofrecer «Repetir» con «Una sola vez» por defecto, «De lunes a viernes» y «Elegir días». Permitir seleccionar los días con teclado y anunciar su estado.
- Usar la fecha de salida como inicio del intervalo y pedir una fecha final incluida. Contar solo los días elegidos. Si el intervalo está invertido, falta la fecha final o no hay salidas, explicar el problema antes de publicar.
- Mostrar las fechas previstas y el total antes de confirmar. Mantener la hora local de salida, la ruta confirmada en el mapa, las plazas y las condiciones. Si hay vuelta, conservar la hora local y la diferencia de días entre ida y vuelta.
- Cada salida tiene sus propias plazas y solicitudes. Editar o eliminar una fecha afecta solo a esa fecha. Una solicitud de pasajero no se extiende a otras salidas.

### Contrato de publicación

POST /api/trayectos admite recurrencia opcional solo sin evento. Usar fechaHora como inicio, hasta como fecha final inclusiva y diasSemana ISO (lunes 1 a domingo 7). Generar de 1 a 90 salidas futuras en hora de Madrid. Conservar la hora local incluso al cambiar de horario. Rechazar fechas inexistentes, intervalos vacíos o más de 90 salidas con 400. Publicar atómicamente. Devolver 201 con la primera salida y recargar el listado. El cliente genera un UUID idSerie una vez por intento de publicación y lo conserva en los reintentos. Un UUID ya publicado devuelve 409 sin crear duplicados. Si se omite recurrencia se mantiene el flujo individual.

### Reservas recurrentes del pasajero

Como pasajero quiero solicitar en una sola acción las salidas que necesito de una serie publicada y saber en qué fechas tengo plaza confirmada.

1. Desde una salida de una serie, conservar «Solicitar plaza» y ofrecer «Solicitar varios días». Mostrar únicamente las salidas futuras publicadas de esa serie, ordenadas por fecha, con hora, vuelta si procede y plazas disponibles. No agrupar por coincidencia de conductor, horario o coordenadas.
2. Permitir elegir un intervalo incluido, marcar de lunes a viernes o elegir días de la semana y desmarcar fechas concretas. Mostrar las fechas finales antes de enviar. No solicitar viajes publicados después de confirmar.
3. Mostrar sin seleccionar las fechas sin plazas o con solicitud existente, con el motivo en texto. Excluir las salidas propias. Usar casillas con etiquetas de fecha y hora, resumen accesible del total y botón «Solicitar N días» desactivado sin fechas elegibles.
4. Al confirmar, enviar una solicitud por salida seleccionada. Bloquear el doble envío. Cada solicitud empieza pendiente y se notifica al conductor según las reglas vigentes. Solo una aceptación confirma plaza y consume capacidad en esa salida. El conductor puede aceptar el lunes y rechazar el martes.
5. Mostrar el resultado por fecha y anunciar el resumen. Si falla una fecha, conservar las solicitudes realizadas. Consultar el estado actualizado antes de reintentar solo los fallos para no duplicar solicitudes ni notificaciones. Si no se puede verificar el resultado, indicarlo como pendiente de comprobación.
6. Desde «Mis viajes», permitir retirar solicitudes pendientes o liberar plazas aceptadas de una fecha o de varias fechas futuras de la serie. Antes de confirmar, distinguir cuántas solicitudes se retiran y cuántas plazas se liberan. Conservar las fechas no seleccionadas y el historial.

### Contrato y persistencia para identificar la serie

- Añadir a TRAYECTOS una columna ID_SERIE de tipo uniqueidentifier nullable. Usar el UUID de la publicación como identificador común para las salidas de una publicación recurrente. Los viajes individuales y anteriores conservan NULL. No inferir series históricas.
- Exponer en TrayectoDto el campo de solo lectura idSerie (string, formato uuid, nullable). Agrupar por idSerie desde el listado completo de GET /api/trayectos antes de aplicar filtros de pantalla. Mantener la visibilidad y privacidad de las solicitudes actuales.
- Reutilizar Trayectos_CreateSolicitud, Trayectos_CancelMySolicitud y Trayectos_RespondSolicitud por idTrayecto mediante el cliente generado. Mantener UNIQUE (IDTRAYECTO, IDPASAJERO). La selección múltiple no requiere otro estado de solicitud ni una reserva global.
- Separar la creación de la serie, que debe ser atómica, de las solicitudes de pasajeros, que tienen resultado independiente por fecha.

### Criterios de aceptación de recurrencia

- Del lunes 11 al domingo 17 de enero de 2027, «De lunes a viernes» a las 08:00 muestra cinco salidas del 11 al 15. Con vuelta a las 16:00 cada día se crean cinco trayectos con vuelta.
- Elegir martes y jueves en ese intervalo produce solo los días 12 y 14. Cancelar el 12 conserva el 14 y sus solicitudes.
- Aceptar una plaza para el lunes no reduce las plazas del martes. Un error de validación no deja salidas parciales.
- «Una sola vez» conserva el formulario y el contrato actuales.

- Del 11 al 15 de enero de 2027, elegir lunes, miércoles y viernes y excluir el miércoles envía solo dos solicitudes, para los días 11 y 15. Otra serie del mismo conductor con el mismo horario no aparece.
- Si el lunes ya está solicitado, el martes está completo y el viernes tiene una plaza, seleccionar la semana conserva el lunes, explica la indisponibilidad del martes y permite solicitar el viernes.
- Si el conductor acepta el lunes y rechaza el viernes, mostrar ambos estados en texto. Liberar el lunes repone una sola plaza y no modifica el viernes.
- Si se pierde la respuesta del miércoles, comprobar la solicitud existente antes del reintento. No repetir solicitudes del lunes ni del viernes.
- Retirar en bloque dos pendientes y una aceptada libera exactamente una plaza. Las salidas de la serie no seleccionadas permanecen intactas.
- Con teclado se pueden seleccionar días, excluir una fecha, confirmar y consultar el resultado. Un viaje individual conserva su flujo de solicitud habitual.

## Periodo del listado

- Seleccionar esta semana (lunes a domingo), este mes o todas las fechas (predeterminado). Mostrar por defecto solo elementos vigentes mediante «Ocultar pasados», desactivable. El calendario de eventos queda al margen de ambos filtros.
- Comparar el inicio con el intervalo en hora local del campus. Considerar pasado tras la fecha final o vuelta, usando el inicio cuando no haya fin. Combinar con los demás filtros y comprobar cambios de mes y semana.

## Series en el listado

- Mostrar una sola tarjeta por idSerie tras aplicar los filtros, con distintivo de recurrencia, número de salidas visibles y selector de fecha y hora. Elegir inicialmente la próxima salida visible o la última si todas son pasadas. Cada trayecto sin serie mantiene su tarjeta.
- El mapa, las plazas, la edición y el borrado operan sobre la fecha elegida. Conservar la selección múltiple de reservas. Un enlace directo debe revelar la fecha solicitada, incluso si es pasada.

PROFESOR y ADMINISTRADOR pueden modificar y borrar viajes ajenos y responder solicitudes como moderadores. Mantener la identidad del conductor y las acciones personales de pasajero.

## Histórico de solo lectura

- Un evento finaliza al alcanzar fechaHoraFin o, si no existe, fechaHora. Cada salida finaliza en fechaHoraVuelta cuando tiene vuelta, y en fechaHora en otro caso. La regla es independiente de los filtros y del calendario.
- Conservar la consulta de detalles, mapa e historial. Bloquear altas y bajas de asistencia, equipos, solicitudes, invitaciones, cambios de responsable y reservas, incluidas las respuestas desde la bandeja. Los avisos vencidos se muestran informativos y se excluyen de pendientes. Las demás fechas vigentes de una serie siguen disponibles.
- Bloquear también la edición y el borrado, salvo para PROFESOR y ADMINISTRADOR. La edición de equipos finalizados no cambia miembros ni invitados. No crear viajes vinculados a un evento terminado ni vincularle otros viajes. Mantener el borrado en cascada de eventos.
- Verificar en servidor el estado persistido antes de modificarlo y devolver 409 para operaciones vencidas, incluso si se abrió el formulario antes del cierre. Probar como participante, responsable y moderador.
