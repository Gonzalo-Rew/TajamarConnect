# Feature 05: Notificaciones e Historial de Actividad (Front-End)

- **Estado:** En Progreso
- **Rama Spec:** spec/notificaciones
- **Rama Implementación:** feat/front-notificaciones
- **Autor:** Equipo TajamarConnect

## 1. Objetivo
Implementar la visualización y gestión de notificaciones en la interfaz de TajamarConnect. El sistema utiliza un modelo de *pull* donde el frontend consulta el estado de la bandeja a demanda.

## 2. Requerimientos Funcionales
1. **Indicador de Notificaciones:** En la barra superior (TopNav), el icono de la campana mostrará un badge numérico con la cantidad de notificaciones no leídas (`totalNoLeidas`).
2. **Menú Desplegable (Popover):** Al hacer clic en la campana, se desplegará una lista con las notificaciones recibidas.
3. **Gestión de Notificaciones:**
    - Visualización de título, mensaje y fecha de creación.
    - Indicador visual (ej. punto destacado o fondo distinto) para notificaciones no leídas.
    - Acción de marcar como leída individualmente (`PATCH /api/notificaciones/{idNotificacion}/leida`).
    - Acción de marcar todas como leídas (`PATCH /api/notificaciones/leer-todas`).
    - Acción de eliminar notificación (`DELETE /api/notificaciones/{idNotificacion}`).
4. **Navegación:** Al hacer clic en el cuerpo de una notificación, se redirigirá al usuario a la vista correspondiente (evento, equipo o trayecto) según el ID vinculado (`idEvento`, `idEquipo`, `idTrayecto`).

## 3. Lógica de Negocio
- **Actualización:** El componente realizará un `fetch` inicial al montar y podrá realizar refrescos bajo demanda (ej. al abrir el menú) para mantener el contador `totalNoLeidas` actualizado.
- **Formato:** Se respetará el `NotificacionDto` generado, usando los tipos `NotificacionTipo` y `NotificacionModoInteraccion` para decidir la redirección.

## 4. Criterios de Aceptación
- [ ] Visualización correcta del badge `totalNoLeidas` en `TopNav`.
- [ ] Apertura/cierre del menú desplegable al interactuar con la campana.
- [ ] Llamadas a API correctas según `specs/openapi/api.yaml`.
- [ ] Redirección correcta según tipo de notificación.
- [ ] Persistencia: las notificaciones marcadas como leídas o eliminadas se reflejan correctamente tras recargar la página.
- [ ] Cumplimiento de `npm run verify` (estricto).
