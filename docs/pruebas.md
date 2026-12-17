# Verificación reproducible

Ejecuta los comandos desde la raíz después de la [instalación](instalacion.md).

| Comando | Alcance |
|---|---|
| `npm run verify` | Redocly, NSwag, Orval, restauración .NET, compilación, tipos estrictos y Vite. Revisa el diff de los artefactos generados. |
| `dotnet run --project backend/tests/CampusChecks` | Windows con SQL Server LocalDB. Comprueba recurrencia, cambio horario de Madrid, límite de 90, acceso a equipos, moderación, vencimientos, salud y eliminación en cascada. |
| `npm --prefix tests test` | Playwright con API simulada sobre la compilación local. Comprueba solicitud y aceptación, viajes, actividad, perfil, salto de teclado al contenido, ruta desconocida y recarga. |
| `npm --prefix tests test -- --capturas` | Repite el recorrido y actualiza las imágenes ficticias de docs/capturas. |
| `npm --prefix frontend audit --omit=dev` | Consulta avisos de dependencias de ejecución. |

## Resultado local del 17 de diciembre de 2026

Compilación y controles de LocalDB correctos desde una copia limpia. Redocly recomienda documentar un 4xx para salud. El contrato de esa operación contempla 200 y 503. La herramienta de generación también avisa sobre import.meta al leer la configuración. La compilación de Vite finaliza.

En Edge, Axe analizó diez estados de escritorio a 1440 × 940 y cuatro vistas a 375 × 812 sin infracciones detectadas ni desbordamiento horizontal del documento. Se corrigieron los controles anidados de Eventos y el nombre accesible de una notificación. La auditoría de dependencias de ejecución del frontend devolvió cero vulnerabilidades conocidas.

La API local devolvió 200 con SQL disponible y 503 en un proceso aislado con la conexión apuntando a un puerto local no disponible.

## Comprobaciones manuales pendientes en el entorno de pruebas

1. Con dos cuentas del portal abre ventanas independientes. Solicita una plaza y confirma desde el conductor. Recarga ambas sesiones y coteja la ocupación.
2. Prueba la última plaza con dos solicitudes simultáneas. Verifica que la ocupación nunca supera la capacidad.
3. Comprueba búsquedas, marcadores y coordenadas con el proveedor de mapas habilitado.
4. Recorre los diálogos con teclado y lector de pantalla. Prueba zoom al 200 %, foco al cerrar y avisos de errores. Axe cubre solo parte de la accesibilidad.
5. Con un evento desechable verifica que el aviso de borrado permite cancelar y que al confirmar desaparecen sus viajes. Nunca uses un evento compartido para este ensayo.
