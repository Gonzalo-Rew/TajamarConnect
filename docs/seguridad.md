# Seguridad y privacidad

## Revisión de la entrega

- El portal autentica al usuario. CampusAuthService relaciona la cuenta con los datos del centro. La interfaz adapta las acciones al rol y el servidor debe comprobar cada operación. La sesión usa un token en localStorage, accesible a scripts del mismo origen. Evita HTML sin sanear y dependencias de terceros innecesarias.
- El responsable del equipo decide las solicitudes y el conductor las plazas. PROFESOR y ADMINISTRADOR pueden moderar contenido y editar perfiles de campus ajenos. El cierre de participación también les afecta. La excepción en registros finalizados cubre editar y borrar.
- Los [controles de integración](../backend/tests/CampusChecks/Program.cs) prueban rechazos por permisos, operaciones vencidas, duplicados y borrado vinculado. Usan identidad simulada. Queda por validar la sesión completa con cuentas institucionales de prueba.
- La comprobación de salud expone únicamente la disponibilidad de SQL. No devuelve causas internas. Evita registrar cabeceras de autorización, contraseñas y búsquedas de ubicaciones.
- Correos, matrículas, horarios y puntos de encuentro pueden identificar a personas. Para demostraciones usa datos ficticios. El geocodificador puede recibir el texto de búsqueda y el proveedor de mapas puede recibir el área visualizada.

## Antes de exponer un servidor

Restringe los orígenes, fuerza HTTPS, limita el acceso a Swagger y revisa la frecuencia de consultas a salud y autenticación. Revisa la duración y revocación del token, la política de contenido, la conservación de datos y el acceso a copias. Usa secretos del entorno y una identidad SQL con permisos mínimos. Si se filtra una clave, revócala y sustituye su valor. Esta revisión no certifica seguridad ni cumplimiento normativo.
