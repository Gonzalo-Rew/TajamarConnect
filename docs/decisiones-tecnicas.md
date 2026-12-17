# Decisiones técnicas

| Decisión | Motivo | Consecuencia |
|---|---|---|
| OpenAPI compartido | Cuatro desarrolladores pueden acordar la interfaz antes de programar. | Cada cambio requiere regenerar ambos clientes y revisar diferencias. |
| Una fila por salida y una serie común | La capacidad y las respuestas varían entre días. | El listado agrupa por serie y conserva el detalle por fecha. El límite de 90 acota cada publicación. |
| Historial del navegador y carga diferida | Abrir enlaces directos y evitar cargar el mapa durante el acceso. | El servidor debe resolver las rutas de interfaz. Los filtros en memoria pueden perderse al recargar. |
| Identidad institucional | Reutilizar cuentas y roles existentes. | El acceso completo depende del portal y de los datos de matrícula. |
| Pruebas separadas de interfaz y SQL | Repetir el recorrido sin exponer datos del alumnado. | Las respuestas simuladas requieren contrastar periódicamente el flujo con el contrato y el portal. |
| Bloqueo de acciones vencidas en el servidor | Una pestaña puede quedar abierta hasta después del cierre. | La bandeja y los detalles deben actualizarse ante un rechazo por cambio de estado. |
