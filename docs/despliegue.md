# Preparación de un entorno

Guía operativa para una futura instalación. Esta entrega se ejecuta en local.

1. Registra la revisión de Git, conserva los artefactos anteriores y verifica la restauración de una copia de SQL en un entorno aislado. Revisa las [migraciones](base-de-datos.md) y ejecuta las [pruebas](pruebas.md).
2. Compila el cliente con `npm --prefix frontend run build` y genera los binarios con `dotnet publish backend/src/TajamarConnect.Api -c Release -o artifacts/api`. Conserva frontend/dist y artifacts/api como pareja versionada.
3. Configura `ConnectionStrings__DefaultConnection`, `ExternalAuth__BaseUrl`, `Locations__SearchUrl` y `Cors__AllowedOrigins__0` según el entorno. En producción revisa el proveedor de búsqueda. Las variables VITE son visibles al cliente. Nunca incluyas secretos en ellas.
4. Sirve los estáticos por HTTPS. En el mismo origen, enruta /api al proceso .NET antes de aplicar la recuperación de rutas de la aplicación. Devuelve index.html al navegar a /eventos, /viajes, /actividad, /perfil y otras rutas de interfaz. Evita devolver HTML para llamadas de API o archivos ausentes.
5. Comprueba /api/health, acceso institucional, recarga de las cuatro secciones y compatibilidad del esquema. Supervisa errores, latencia y respuestas 503 sin guardar información privada.

**Reversión.** Si fallan las comprobaciones, detén las escrituras y recupera la pareja anterior de cliente y servidor. Confirma la compatibilidad del esquema antes de reabrir el acceso. Si es necesaria una restauración de datos, coordínala con el responsable de SQL y evalúa las escrituras posteriores a la copia.
