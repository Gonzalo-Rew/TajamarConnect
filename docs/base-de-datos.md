# SQL Server y modelo de datos

El [modelo de dominio](../specs/domain/entities.md) describe las tablas. El diagrama resume relaciones lógicas. La matrícula identifica al participante en el curso y es distinta de la cuenta del portal.

```mermaid
erDiagram
  USUARIO ||--o{ MATRICULA : tiene
  CURSO ||--o{ MATRICULA : incluye
  MATRICULA ||--o{ EVENTO : organiza
  EVENTO ||--o{ ASISTENCIA : registra
  MATRICULA ||--o{ ASISTENCIA : participa
  EVENTO ||--o{ EQUIPO : agrupa
  EQUIPO ||--o{ MIEMBRO : contiene
  MATRICULA ||--o{ MIEMBRO : integra
  EVENTO o|--o{ TRAYECTO : vincula
  MATRICULA ||--o{ TRAYECTO : conduce
  TRAYECTO ||--o{ SOLICITUD : recibe
  MATRICULA ||--o{ SOLICITUD : solicita
```

Cada salida conserva su fecha, capacidad y solicitudes. `ID_SERIE` permite agrupar salidas relacionadas y puede ser nulo. La eliminación de un evento incluye los viajes vinculados. Las notificaciones y el historial sirven para responder y consultar la actividad.

## Preparación

Las migraciones versionadas de coordenadas y series son incrementales. Parten de un esquema previo. Para una instalación institucional solicita una copia autorizada y anonimizada con la estructura base y las identidades de prueba correspondientes al portal. Comprueba qué cambios están ya aplicados antes de generar o ejecutar SQL.

Para inspeccionar el esquema actual desde la raíz, tras compilar, con dotnet-ef 9 disponible

```sh
dotnet ef dbcontext script --project backend/src/TajamarConnect.Api --no-build --output esquema.sql
```

Este script describe el modelo completo sin datos del centro. No lo ejecutes sobre una base existente. Para pruebas desechables, CampusChecks crea un catálogo LocalDB nuevo con EnsureCreated, inserta sus propios datos y lo elimina al finalizar. No mezcles ese catálogo con migraciones incrementales.
