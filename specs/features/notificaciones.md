# Bandeja de notificaciones

- **Estado:** Implementada en dev · verificar criterios en cada entrega

## Consulta y navegación

- Usar Bandeja_List en la campana con páginas de 20 y cursor exclusivo. Conservar Notificaciones_List completo para clientes anteriores. Filtrar siempre por matrícula de destino. El contador global no depende del filtro ni del cursor.
- Todas, no leídas y pendientes. Pendiente significa interactiva pendiente, incluso leída. Agrupar por fecha local. Al marcar todas usar Notificaciones_MarkAllRead sobre toda la bandeja. Notificaciones_Delete retira solo el aviso. La participación no cambia por leer o borrar.
- Ofrecer “Borrar todas” en la bandeja: pedir confirmación con un diálogo de la aplicación (nunca `window.confirm` ni `alert`), llamar a `Notificaciones_DeleteAll` y vaciar la lista y el contador de no leídas. No afecta a otros usuarios ni a la participación.
- Actualizar al entrar, abrir, recuperar la visibilidad y cada 30 segundos con pestaña visible. Descartar respuestas obsoletas, mostrar errores y permitir reintentar. Ajustar el panel al móvil y permitir Escape.
- Abrir marca como leído mediante Notificaciones_MarkRead y selecciona el evento, equipo o viaje por ID, incluso desde la misma pestaña. Sin referencia vigente, mostrar solo información. Avisar si el elemento ya no existe.

## Respuestas y conservación del historial

- Ofrecer aceptar y rechazar para team_invite y ride_request interactivas pendientes. Enviar idNotificacion a Equipos_RespondInvitation o Trayectos_RespondSolicitud. En viajes consultar Trayectos_GetById y localizar la solicitud pendiente del emisor. Validar en servidor el aviso, destinatario, emisor de la solicitud, recurso y vigencia. Mantener permisos y límites existentes. Rechazar avisos obsoletos con 409 sin repetir la operación. Mantener compatibilidad con respuestas fuera de la bandeja.
- Al responder, actualizar solo avisos pendientes de la interacción, marcar como leído el aviso contestado y recargar los datos afectados. Permitir reintentar tras error y bloquear doble envío. Una nueva invitación o solicitud nunca cambia el resultado de otra anterior.
- Al desvincular un viaje por eliminación del evento, mantener sus solicitudes activas. Al eliminar el propio viaje o equipo, desactivar sus avisos pendientes sin reescribir decisiones anteriores. Sin cambios de tablas. Limitar título y mensaje a 150 y 500 unidades UTF-16 y respetar los límites del historial.
- Al eliminar un equipo de hackathon, notificar a todos sus miembros confirmados y pendientes (excepto al owner que lo elimina) con `team_update` informativo de que el equipo fue eliminado; las invitaciones pendientes del equipo quedan desactivadas.
- Pruebas de aceptación: rechazo y reinvitación, retirada y nueva solicitud, aviso obsoleto, lectura y borrado, cursor sin duplicados, contador global, eliminación del evento con viaje, móvil de 320 px, navegación al elemento exacto y actualización sin recargar la página.

## Peticiones de acceso a equipos

Usar team_update interactiva pendiente dirigida al responsable, con emisor solicitante, evento y equipo. El aviso es también la solicitud y no se puede borrar mientras esté pendiente. Al resolver, desactivar las acciones y enviar team_update simple al solicitante. Mantener los avisos informativos y las invitaciones existentes. Verificar respuesta desde bandeja y equipo sin doble alta.

## Histórico de solo lectura

- Un evento finaliza al alcanzar fechaHoraFin o, si no existe, fechaHora. Cada salida finaliza en fechaHoraVuelta cuando tiene vuelta, y en fechaHora en otro caso. La regla es independiente de los filtros y del calendario.
- Conservar la consulta de detalles, mapa e historial. Bloquear altas y bajas de asistencia, equipos, solicitudes, invitaciones, cambios de responsable y reservas, incluidas las respuestas desde la bandeja. Los avisos vencidos se muestran informativos y se excluyen de pendientes. Las demás fechas vigentes de una serie siguen disponibles.
- Bloquear también la edición y el borrado, salvo para PROFESOR y ADMINISTRADOR. La edición de equipos finalizados no cambia miembros ni invitados. No crear viajes vinculados a un evento terminado ni vincularle otros viajes. Mantener el borrado en cascada de eventos.
- Verificar en servidor el estado persistido antes de modificarlo y devolver 409 para operaciones vencidas, incluso si se abrió el formulario antes del cierre. Probar como participante, responsable y moderador.
