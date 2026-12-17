# Modelo de Dominio y Base de Datos (SQL Server)

Este documento es el registro vivo de entidades persistentes, tablas y convenciones de base de datos para **TajamarConnect** (sobre la base de datos existente `AZURETAJAMAR` en Azure SQL Server).

> **Regla SDD:** Ninguna entidad o tabla puede añadirse a `AppDbContext` sin haber sido aprobada previamente aquí dentro de una rama `spec/<nombre-feature>`.

---

## Convenciones SQL Server & EF Core

- **Motor:** Microsoft SQL Server (`Microsoft.EntityFrameworkCore.SqlServer`).
- **Esquema por defecto:** `dbo`.
- **Origen del esquema:** Ingenierizado mediante `dotnet ef dbcontext scaffold` contra la base de datos existente (`AZURETAJAMAR`). No se ejecutan migraciones ni `EnsureCreated` que recreen las tablas ya desplegadas.
- **Claves primarias:** Enteros (`int`, `IDENTITY` en las tablas satélite de TajamarConnect; generadas externamente en las tablas institucionales de Tajamar).
- **Namespace de entidades:** `TajamarConnect.Api.Data.Entities`.

---

## Entidades Registradas

### 1. Tablas Institucionales del Campus (Solo lectura desde TajamarConnect)

#### `Usuariostajamar` (Tabla `dbo.USUARIOSTAJAMAR`)
| Columna SQL | Propiedad C# | Tipo | Nulable | Restricciones / Notas |
| :--- | :--- | :--- | :--- | :--- |
| `IDUSUARIO` | `Idusuario` | `int` | No | PK (`ValueGeneratedNever`) |
| `NOMBRE` | `Nombre` | `nvarchar(70)` | Sí | Nombre del usuario |
| `APELLIDOS` | `Apellidos` | `nvarchar(70)` | Sí | Apellidos del usuario |
| `EMAIL` | `Email` | `nvarchar(70)` | Sí | Índice único `u_mailuser` |
| `ESTADO` | `Estado` | `bit` | Sí | `1` = activo |
| `IMAGEN` | `Imagen` | `nvarchar(600)` | Sí | Avatar / foto de perfil |
| `PASSWORD` | `Password` | `nvarchar(100)` | Sí | Hash (nunca expuesto en DTOs) |
| `IDROLE` | `Idrole` | `int` | Sí | FK -> `ROLESCHARLASTAJAMAR.IDROLE` |

#### `Rolescharlastajamar` (Tabla `dbo.ROLESCHARLASTAJAMAR`)
| Columna SQL | Propiedad C# | Tipo | Nulable | Restricciones / Notas |
| :--- | :--- | :--- | :--- | :--- |
| `IDROLE` | `Idrole` | `int` | No | PK (`ValueGeneratedNever`) |
| `ROLE` | `Role` | `nvarchar(50)` | Sí | Ej.: `ADMINISTRADOR`, `PROFESOR`, `ALUMNO` |

#### `Cursostajamar` (Tabla `dbo.CURSOSTAJAMAR`)
| Columna SQL | Propiedad C# | Tipo | Nulable | Restricciones / Notas |
| :--- | :--- | :--- | :--- | :--- |
| `IDCURSO` | `Idcurso` | `int` | No | PK (`ValueGeneratedNever`) |
| `NOMBRE` | `Nombre` | `nvarchar(150)` | Sí | Nombre oficial del curso |
| `FECHAINICIO` | `Fechainicio` | `datetime` | Sí | Fecha de inicio del curso |
| `FECHAFIN` | `Fechafin` | `datetime` | Sí | Fecha de fin del curso |
| `ACTIVO` | `Activo` | `bit` | Sí | `1` = curso activo actual |

#### `Cursosusuariostajamar` (Tabla `dbo.CURSOSUSUARIOSTAJAMAR`)
| Columna SQL | Propiedad C# | Tipo | Nulable | Restricciones / Notas |
| :--- | :--- | :--- | :--- | :--- |
| `IDCURSOSUSUARIOS` | `Idcursosusuarios` | `int` | No | PK (`ValueGeneratedNever`) — identificador de matrícula usuario+curso |
| `IDCURSO` | `Idcurso` | `int` | Sí | FK -> `CURSOSTAJAMAR.IDCURSO`; `UNIQUE (IDCURSO, IDUSUARIO)` |
| `IDUSUARIO` | `Idusuario` | `int` | Sí | FK -> `USUARIOSTAJAMAR.IDUSUARIO` |

---

### 2. Perfil Satélite de Campus

#### `PerfilesCampus` (Tabla `dbo.PERFILES_CAMPUS`)
| Columna SQL | Propiedad C# | Tipo | Nulable | Restricciones / Notas |
| :--- | :--- | :--- | :--- | :--- |
| `IDPERFIL` | `Idperfil` | `int` | No | PK (`IDENTITY`) |
| `IDCURSOSUSUARIOS` | `Idcursosusuarios` | `int` | No | FK única (`UNIQUE`) -> `CURSOSUSUARIOSTAJAMAR.IDCURSOSUSUARIOS` |
| `OBSERVACIONES` | `Observaciones` | `nvarchar(500)` | Sí | Notas / preferencias del alumno |
| `VEHICULO` | `Vehiculo` | `nvarchar(150)` | Sí | Descripción del vehículo |
| `FECHA_ACTUALIZACION` | `FechaActualizacion` | `datetime` | No | Default `(getdate())` |

---

### 3. Categorías, Eventos y Asistencia

#### `Categorium` (Tabla `dbo.CATEGORIA`)
| Columna SQL | Propiedad C# | Tipo | Nulable | Restricciones / Notas |
| :--- | :--- | :--- | :--- | :--- |
| `IDCATEGORIA` | `Idcategoria` | `int` | No | PK (`IDENTITY`) |
| `NOMBRE` | `Nombre` | `nvarchar(60)` | No | Único (`categoria_nombre_unique`) |
| `COLOR_CLAVE` | `ColorClave` | `nvarchar(30)` | No | Clave de color para la UI |
| `ACTIVA` | `Activa` | `bit` | No | Default `1` |

#### `Evento` (Tabla `dbo.EVENTOS`)
| Columna SQL | Propiedad C# | Tipo | Nulable | Restricciones / Notas |
| :--- | :--- | :--- | :--- | :--- |
| `IDEVENTO` | `Idevento` | `int` | No | PK (`IDENTITY`) |
| `TITULO` | `Titulo` | `nvarchar(150)` | No | Título del evento o hackathon |
| `DESCRIPCION` | `Descripcion` | `nvarchar(1000)` | No | Descripción detallada |
| `TIPO` | `Tipo` | `varchar(20)` | No | `'evento'` o `'hackathon'` |
| `FECHA_HORA` | `FechaHora` | `datetime` | No | Inicio del evento |
| `FECHA_HORA_FIN` | `FechaHoraFin` | `datetime` | Sí | Fin del evento (`> FECHA_HORA` cuando se indica) |
| `UBICACION` | `Ubicacion` | `nvarchar(150)` | No | Lugar o sala |
| `MAX_POR_GRUPO` | `MaxPorGrupo` | `int` | Sí | `>= 2` en hackathons; `null` en eventos abiertos |
| `IDORGANIZADOR` | `Idorganizador` | `int` | No | FK -> `CURSOSUSUARIOSTAJAMAR.IDCURSOSUSUARIOS` |
| `FECHA_CREACION` | `FechaCreacion` | `datetime` | No | Default `(getdate())` |

#### `EventoCategorium` (Tabla `dbo.EVENTO_CATEGORIA`)
| Columna SQL | Propiedad C# | Tipo | Nulable | Restricciones / Notas |
| :--- | :--- | :--- | :--- | :--- |
| `IDEVENTOCATEGORIA` | `Ideventocategoria` | `int` | No | PK (`IDENTITY`) |
| `IDEVENTO` | `Idevento` | `int` | No | FK -> `EVENTOS.IDEVENTO`; `UNIQUE (IDEVENTO, IDCATEGORIA)` |
| `IDCATEGORIA` | `Idcategoria` | `int` | No | FK -> `CATEGORIA.IDCATEGORIA` |

#### `EventoAsistente` (Tabla `dbo.EVENTO_ASISTENTES`)
| Columna SQL | Propiedad C# | Tipo | Nulable | Restricciones / Notas |
| :--- | :--- | :--- | :--- | :--- |
| `IDASISTENCIA` | `Idasistencia` | `int` | No | PK (`IDENTITY`) |
| `IDEVENTO` | `Idevento` | `int` | No | FK -> `EVENTOS.IDEVENTO`; `UNIQUE (IDEVENTO, IDCURSOSUSUARIOS)` |
| `IDCURSOSUSUARIOS` | `Idcursosusuarios` | `int` | No | FK -> `CURSOSUSUARIOSTAJAMAR.IDCURSOSUSUARIOS` |
| `FECHA_INSCRIPCION` | `FechaInscripcion` | `datetime` | No | Default `(getdate())` |

---

### 4. Equipos de Hackathon e Invitaciones

#### `EquiposHackathon` (Tabla `dbo.EQUIPOS_HACKATHON`)
| Columna SQL | Propiedad C# | Tipo | Nulable | Restricciones / Notas |
| :--- | :--- | :--- | :--- | :--- |
| `IDEQUIPO` | `Idequipo` | `int` | No | PK (`IDENTITY`) |
| `IDEVENTO` | `Idevento` | `int` | No | FK -> `EVENTOS.IDEVENTO` |
| `NOMBRE` | `Nombre` | `nvarchar(100)` | No | Nombre del equipo |
| `IDEA_PROYECTO` | `IdeaProyecto` | `nvarchar(500)` | No | Resumen de la idea o reto |
| `MAX_MIEMBROS` | `MaxMiembros` | `int` | No | Aforo máximo del equipo |
| `IDOWNER` | `Idowner` | `int` | No | FK -> `CURSOSUSUARIOSTAJAMAR.IDCURSOSUSUARIOS` |
| `FECHA_CREACION` | `FechaCreacion` | `datetime` | No | Default `(getdate())` |

#### `MiembrosEquipoHackathon` (Tabla `dbo.MIEMBROS_EQUIPO_HACKATHON`)
| Columna SQL | Propiedad C# | Tipo | Nulable | Restricciones / Notas |
| :--- | :--- | :--- | :--- | :--- |
| `IDMIEMBROEQUIPO` | `Idmiembroequipo` | `int` | No | PK (`IDENTITY`) |
| `IDEQUIPO` | `Idequipo` | `int` | No | FK -> `EQUIPOS_HACKATHON.IDEQUIPO`; `UNIQUE (IDEQUIPO, IDCURSOSUSUARIOS)` |
| `IDEVENTO` | `Idevento` | `int` | No | FK -> `EVENTOS.IDEVENTO`; índice único filtrado `(IDEVENTO, IDCURSOSUSUARIOS) WHERE ESTADO='confirmado'` |
| `IDCURSOSUSUARIOS` | `Idcursosusuarios` | `int` | No | FK -> `CURSOSUSUARIOSTAJAMAR.IDCURSOSUSUARIOS` |
| `ESTADO` | `Estado` | `varchar(20)` | No | `'confirmado'` o `'pendiente'` |
| `FECHA_CREACION` | `FechaCreacion` | `datetime` | No | Default `(getdate())` |

---

### 5. Viajes Compartidos

#### `Trayecto` (Tabla `dbo.TRAYECTOS`)
| Columna SQL | Propiedad C# | Tipo | Nulable | Restricciones / Notas |
| :--- | :--- | :--- | :--- | :--- |
| `IDTRAYECTO` | `Idtrayecto` | `int` | No | PK (`IDENTITY`) |
| `ID_SERIE` | `IdSerie` | `uniqueidentifier` | Sí | UUID común a las salidas de una publicación recurrente, con índice. NULL para viajes individuales. |
| `IDCONDUCTOR` | `Idconductor` | `int` | No | FK -> `CURSOSUSUARIOSTAJAMAR.IDCURSOSUSUARIOS` |
| `IDEVENTO` | `Idevento` | `int` | Sí | FK opcional -> `EVENTOS.IDEVENTO` |
| `ORIGEN` | `Origen` | `nvarchar(150)` | No | Punto de salida |
| `DESTINO` | `Destino` | `nvarchar(150)` | No | Punto de llegada |
| `ORIGEN_LATITUD` | `OrigenLatitud` | `decimal(9,6)` | Sí | WGS84 ±90 grados |
| `ORIGEN_LONGITUD` | `OrigenLongitud` | `decimal(9,6)` | Sí | WGS84 ±180 grados |
| `DESTINO_LATITUD` | `DestinoLatitud` | `decimal(9,6)` | Sí | WGS84 ±90 grados |
| `DESTINO_LONGITUD` | `DestinoLongitud` | `decimal(9,6)` | Sí | WGS84 ±180 grados |
| `FECHA_HORA` | `FechaHora` | `datetime` | No | Fecha y hora de salida |
| `TIENE_VUELTA` | `TieneVuelta` | `bit` | No | Indica si incluye viaje de regreso |
| `FECHA_HORA_VUELTA` | `FechaHoraVuelta` | `datetime` | Sí | Obligatoria y `> FECHA_HORA` cuando `TIENE_VUELTA = 1` |
| `PLAZAS_TOTALES` | `PlazasTotales` | `int` | No | Total de asientos ofertados |
| `DIVIDIR_GASTOS` | `DividirGastos` | `bit` | No | Default `1` |
| `OBSERVACIONES_CONDUCTOR` | `ObservacionesConductor` | `nvarchar(500)` | No | Notas del conductor |
| `FECHA_CREACION` | `FechaCreacion` | `datetime` | No | Default `(getdate())` |

Cada extremo admite un par completo o dos valores nulos para datos anteriores. Aplicar restricciones CHECK de integridad del par y rangos inclusivos. Conservar los registros existentes sin inferir posiciones. Las reglas de alta y edición figuran en viajes.md §9.

#### `SolicitudesTrayecto` (Tabla `dbo.SOLICITUDES_TRAYECTO`)
| Columna SQL | Propiedad C# | Tipo | Nulable | Restricciones / Notas |
| :--- | :--- | :--- | :--- | :--- |
| `IDSOLICITUD` | `Idsolicitud` | `int` | No | PK (`IDENTITY`) |
| `IDTRAYECTO` | `Idtrayecto` | `int` | No | FK -> `TRAYECTOS.IDTRAYECTO`; `UNIQUE (IDTRAYECTO, IDPASAJERO)` |
| `IDPASAJERO` | `Idpasajero` | `int` | No | FK -> `CURSOSUSUARIOSTAJAMAR.IDCURSOSUSUARIOS` |
| `ESTADO` | `Estado` | `varchar(20)` | No | `'pendiente'`, `'aceptada'` o `'rechazada'` |
| `FECHA_SOLICITUD` | `FechaSolicitud` | `datetime` | No | Default `(getdate())` |
| `FECHA_RESPUESTA` | `FechaRespuesta` | `datetime` | Sí | Fecha de aceptación o rechazo |

---

### 6. Notificaciones e Historial de Actividad

#### `Notificacione` (Tabla `dbo.NOTIFICACIONES`)
| Columna SQL | Propiedad C# | Tipo | Nulable | Restricciones / Notas |
| :--- | :--- | :--- | :--- | :--- |
| `IDNOTIFICACION` | `Idnotificacion` | `int` | No | PK (`IDENTITY`) |
| `IDCURSOSUSUARIOS_DESTINO` | `IdcursosusuariosDestino` | `int` | No | FK -> `CURSOSUSUARIOSTAJAMAR.IDCURSOSUSUARIOS` |
| `IDCURSOSUSUARIOS_EMISOR` | `IdcursosusuariosEmisor` | `int` | Sí | FK opcional -> `CURSOSUSUARIOSTAJAMAR.IDCURSOSUSUARIOS` |
| `MODO_INTERACCION` | `ModoInteraccion` | `varchar(20)` | No | `'interactiva'` o `'simple'` |
| `TIPO` | `Tipo` | `varchar(30)` | No | `team_invite`, `team_update`, `event_update`, `ride_request`, `ride_update`, `info` |
| `IDEVENTO` | `Idevento` | `int` | Sí | FK opcional -> `EVENTOS.IDEVENTO` |
| `IDEQUIPO` | `Idequipo` | `int` | Sí | FK opcional -> `EQUIPOS_HACKATHON.IDEQUIPO` |
| `IDTRAYECTO` | `Idtrayecto` | `int` | Sí | FK opcional -> `TRAYECTOS.IDTRAYECTO` |
| `TITULO` | `Titulo` | `nvarchar(150)` | No | Título de la notificación |
| `MENSAJE` | `Mensaje` | `nvarchar(500)` | No | Cuerpo de la notificación |
| `ESTADO` | `Estado` | `varchar(20)` | No | `'pendiente'`, `'aceptada'`, `'rechazada'`, `'info'` |
| `LEIDA` | `Leida` | `bit` | No | `0` = no leída, `1` = leída |
| `FECHA_CREACION` | `FechaCreacion` | `datetime` | No | Default `(getdate())` |

#### `HistorialActividad` (Tabla `dbo.HISTORIAL_ACTIVIDAD`)
| Columna SQL | Propiedad C# | Tipo | Nulable | Restricciones / Notas |
| :--- | :--- | :--- | :--- | :--- |
| `IDACTIVIDAD` | `Idactividad` | `int` | No | PK (`IDENTITY`) |
| `IDCURSOSUSUARIOS` | `Idcursosusuarios` | `int` | No | FK -> `CURSOSUSUARIOSTAJAMAR.IDCURSOSUSUARIOS` |
| `CATEGORIA` | `Categoria` | `varchar(20)` | No | `'event'`, `'ride'` o `'profile'` |
| `TITULO` | `Titulo` | `nvarchar(180)` | No | Resumen de la acción |
| `DETALLE` | `Detalle` | `nvarchar(350)` | No | Detalle contextual |
| `ETIQUETA_ESTADO` | `EtiquetaEstado` | `nvarchar(50)` | No | Etiqueta visible en la línea de tiempo |
| `TONO` | `Tono` | `varchar(20)` | No | Tono visual; valores permitidos por `historial_tono_check`: `'info'`, `'success'`, `'warning'`, `'danger'` o `'neutral'` |
| `FECHA_REGISTRO` | `FechaRegistro` | `datetime` | No | Default `(getdate())` |

### Solicitudes de acceso a equipos

Una NOTIFICACION team_update interactiva pendiente con equipo, evento, emisor solicitante y destino responsable representa una solicitud activa. Garantizar una sola pendiente por solicitante y equipo mediante transacción. No requiere nuevas tablas. El borrado de un evento elimina explícitamente sus trayectos y solicitudes dentro de la transacción.
