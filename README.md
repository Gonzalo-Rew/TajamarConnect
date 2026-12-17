<img src="frontend/public/tajamar-connect.svg" width="72" alt="Logo de TajamarConnect">

# TajamarConnect

¿Quién viene al hackathon y cómo llegamos al centro? TajamarConnect conecta eventos, equipos y coche compartido para la comunidad de Tajamar. Una misma persona puede solicitar acceso a un equipo, encontrar un viaje al evento y revisar sus plazas desde Actividad.

**[Guía de demostración](docs/guia-demostracion.md)** · [Guía imprimible](docs/guia-demostracion.pdf) · [Recorrido sin conexión · 50 s](docs/recorrido.mp4) · [Instalación](docs/instalacion.md) · [Manual](docs/manual-usuario.md)

![Eventos y equipos con datos ficticios](docs/capturas/eventos.png)

### Ensayo local con datos ficticios

Con Node 22 y Edge en Windows, ejecuta desde la raíz

```sh
npm --prefix frontend ci
npm --prefix frontend run build
npm --prefix tests ci
npm --prefix tests run demo
```

Pulsa **Entrar** en la ventana que se abre. El ensayo usa la interfaz compilada con respuestas simuladas en Playwright. No necesita cuenta del centro ni SQL Server. Para otros sistemas y el acceso institucional, consulta la [instalación](docs/instalacion.md).

### Cómo funciona

React, TypeScript y Vite consumen una API .NET 9 con EF Core y SQL Server. [OpenAPI](specs/openapi/api.yaml) define el contrato de NSwag y Orval. Para cambiarlo, integra primero la especificación en dev, regenera con `npm run codegen` y verifica con `npm run verify`.

| Para | Consulta |
|---|---|
| Entender el diseño | [Arquitectura y diagramas](docs/arquitectura.md) · [Decisiones](docs/decisiones-tecnicas.md) |
| Revisar datos y permisos | [Base de datos](docs/base-de-datos.md) · [Seguridad](docs/seguridad.md) |
| Validar cambios | [Pruebas](docs/pruebas.md) · [Flujo Git](docs/git-workflow.md) · [Funcionalidades](specs/features) |
| Preparar un entorno | [Operación y despliegue](docs/despliegue.md) |

### Equipo

Ejemplos de contribuciones según el historial del repositorio

- Gonzalo Calvo Engelmo — viajes, mapa e integración.
- Iván (TajIvanR05) — equipos y eventos.
- Marcos Jiménez Vázquez — eventos y viajes.
- José Alonso García-Tapetado — notificaciones.

[Viajes](docs/capturas/viajes.png) · [Reservas](docs/capturas/reservas.png) · [Actividad móvil](docs/capturas/movil-actividad.png)
