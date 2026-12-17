# Arquitectura

```mermaid
flowchart LR
  UI[React y Vite] --> O[Orval y cliente HTTP]
  O --> API[Controladores .NET 9]
  API --> A[CampusAuthService] --> P[Portal institucional]
  API --> E[EF Core 9] --> S[(SQL Server)]
  API --> L[LocationSearch] --> G[Geocodificador]
  C[OpenAPI] -. NSwag .-> API
  C -. Orval .-> O
```

El navegador conserva la sección en la URL y carga cada vista bajo demanda. El cliente centraliza la URL base y el token. La API resuelve la identidad y aplica los permisos antes de modificar el dominio. El mapa depende además de recursos externos del navegador.

## Casos de uso

```mermaid
flowchart LR
  Alumno --> Solicitar[Solicitar equipo o plaza]
  Responsable --> Equipo[Decidir acceso al equipo]
  Conductor --> Viaje[Publicar salidas y decidir plazas]
  Solicitar --> Bandeja[Consultar notificaciones]
  Equipo --> Bandeja
  Viaje --> Bandeja
  Moderador --> Editar[Editar perfiles y moderar contenido]
```

## Solicitud de equipo

```mermaid
sequenceDiagram
  actor Ana
  participant API
  participant SQL
  actor Leo
  Ana->>API: Solicitar entrada en Bit a bit
  API->>SQL: Comprobar vigencia y registrar solicitud
  Leo->>API: Consultar bandeja
  API-->>Leo: Solicitud pendiente
  Leo->>API: Aceptar
  API->>SQL: Validar permisos y estado, actualizar miembros
  Ana->>API: Consultar evento
  API-->>Ana: Equipo actualizado
```

[Modelo de datos](base-de-datos.md) · [Decisiones](decisiones-tecnicas.md) · [Contrato](../specs/openapi/api.yaml)
