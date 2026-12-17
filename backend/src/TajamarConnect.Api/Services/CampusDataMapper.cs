using Microsoft.EntityFrameworkCore;
using TajamarConnect.Api.Data;
using TajamarConnect.Api.Data.Entities;
using TajamarConnect.Api.Generated;

namespace TajamarConnect.Api.Services;

public static class CampusDataMapper
{
    public static DateTimeOffset ToDateTimeOffset(DateTime dt) =>
        new(DateTime.SpecifyKind(dt, DateTimeKind.Utc));

    public static DateTimeOffset? ToDateTimeOffset(DateTime? dt) =>
        dt is null ? null : new DateTimeOffset(DateTime.SpecifyKind(dt.Value, DateTimeKind.Utc));

    public static DateTime ToUtcDateTime(DateTimeOffset dto) =>
        dto.UtcDateTime;

    public static DateTime? ToUtcDateTime(DateTimeOffset? dto) =>
        dto?.UtcDateTime;

    public static string FullName(Usuariostajamar? user)
    {
        if (user is null)
        {
            return string.Empty;
        }

        var first = user.Nombre?.Trim() ?? string.Empty;
        var last = user.Apellidos?.Trim() ?? string.Empty;
        return string.IsNullOrEmpty(last) ? first : $"{first} {last}".Trim();
    }

    public static CategoriaDto ToCategoriaDto(Categorium c) =>
        new()
        {
            IdCategoria = c.Idcategoria,
            Nombre = c.Nombre,
            ColorClave = c.ColorClave,
            Activa = c.Activa
        };

    public static AsistenteEventoDto ToAsistenteDto(EventoAsistente a)
    {
        var user = a.IdcursosusuariosNavigation?.IdusuarioNavigation;
        return new AsistenteEventoDto
        {
            IdAsistencia = a.Idasistencia,
            IdEvento = a.Idevento,
            IdCursosUsuarios = a.Idcursosusuarios,
            IdUsuario = user?.Idusuario,
            Nombre = user?.Nombre ?? string.Empty,
            Apellidos = user?.Apellidos,
            Email = user?.Email,
            Imagen = user?.Imagen,
            FechaInscripcion = ToDateTimeOffset(a.FechaInscripcion)
        };
    }

    public static MiembroEquipoHackathonDto ToMiembroEquipoDto(MiembrosEquipoHackathon m)
    {
        var user = m.IdcursosusuariosNavigation?.IdusuarioNavigation;
        var estado = string.Equals(m.Estado, "confirmado", StringComparison.OrdinalIgnoreCase)
            ? MiembroEquipoEstado.Confirmado
            : MiembroEquipoEstado.Pendiente;

        return new MiembroEquipoHackathonDto
        {
            IdMiembroEquipo = m.Idmiembroequipo,
            IdEquipo = m.Idequipo,
            IdEvento = m.Idevento,
            IdCursosUsuarios = m.Idcursosusuarios,
            IdUsuario = user?.Idusuario,
            Nombre = user?.Nombre ?? string.Empty,
            Apellidos = user?.Apellidos,
            Email = user?.Email,
            Imagen = user?.Imagen,
            Estado = estado,
            FechaCreacion = ToDateTimeOffset(m.FechaCreacion)
        };
    }

    public static EquipoHackathonDto ToEquipoDto(EquiposHackathon eq)
    {
        var ownerUser = eq.IdownerNavigation?.IdusuarioNavigation;
        return new EquipoHackathonDto
        {
            IdEquipo = eq.Idequipo,
            IdEvento = eq.Idevento,
            Nombre = eq.Nombre,
            IdeaProyecto = eq.IdeaProyecto,
            MaxMiembros = eq.MaxMiembros,
            IdOwner = eq.Idowner,
            NombreOwner = FullName(ownerUser),
            FechaCreacion = ToDateTimeOffset(eq.FechaCreacion),
            Miembros = eq.MiembrosEquipoHackathons
                .OrderBy(m => m.Estado == "confirmado" ? 0 : 1)
                .ThenBy(m => m.FechaCreacion)
                .Select(ToMiembroEquipoDto)
                .ToList()
        };
    }

    public static SolicitudTrayectoDto ToSolicitudTrayectoDto(SolicitudesTrayecto s)
    {
        var matricula = s.IdpasajeroNavigation;
        var user = matricula?.IdusuarioNavigation;
        var perfil = matricula?.PerfilesCampus;

        var estado = s.Estado?.ToLowerInvariant() switch
        {
            "aceptada" => SolicitudTrayectoEstado.Aceptada,
            "rechazada" => SolicitudTrayectoEstado.Rechazada,
            _ => SolicitudTrayectoEstado.Pendiente
        };

        return new SolicitudTrayectoDto
        {
            IdSolicitud = s.Idsolicitud,
            IdTrayecto = s.Idtrayecto,
            IdPasajero = s.Idpasajero,
            IdUsuarioPasajero = user?.Idusuario,
            NombrePasajero = user?.Nombre ?? string.Empty,
            ApellidosPasajero = user?.Apellidos,
            EmailPasajero = user?.Email,
            ImagenPasajero = user?.Imagen,
            ObservacionesPasajero = perfil?.Observaciones,
            Estado = estado,
            FechaSolicitud = ToDateTimeOffset(s.FechaSolicitud),
            FechaRespuesta = ToDateTimeOffset(s.FechaRespuesta)
        };
    }

    public static TrayectoDto ToTrayectoDto(Trayecto t)
    {
        var conductorMatricula = t.IdconductorNavigation;
        var conductorUser = conductorMatricula?.IdusuarioNavigation;
        var conductorPerfil = conductorMatricula?.PerfilesCampus;

        var aceptadas = t.SolicitudesTrayectos.Count(s =>
            string.Equals(s.Estado, "aceptada", StringComparison.OrdinalIgnoreCase));
        var plazasLibres = Math.Max(0, t.PlazasTotales - aceptadas);

        return new TrayectoDto
        {
            IdTrayecto = t.Idtrayecto,
            IdSerie = t.IdSerie,
            IdConductor = t.Idconductor,
            IdUsuarioConductor = conductorUser?.Idusuario,
            NombreConductor = conductorUser?.Nombre ?? string.Empty,
            ApellidosConductor = conductorUser?.Apellidos,
            EmailConductor = conductorUser?.Email,
            ImagenConductor = conductorUser?.Imagen,
            VehiculoConductor = conductorPerfil?.Vehiculo,
            IdEvento = t.Idevento,
            TituloEvento = t.IdeventoNavigation?.Titulo,
            Origen = t.Origen,
            Destino = t.Destino,
            OrigenLatitud = (double?)t.OrigenLatitud,
            OrigenLongitud = (double?)t.OrigenLongitud,
            DestinoLatitud = (double?)t.DestinoLatitud,
            DestinoLongitud = (double?)t.DestinoLongitud,
            FechaHora = t.IdSerie.HasValue && t.FechaHora is DateTime localFechaHora
                ? RideSchedule.InMadrid(localFechaHora) : ToDateTimeOffset(t.FechaHora),
            TieneVuelta = t.TieneVuelta,
            FechaHoraVuelta = t.IdSerie.HasValue && t.FechaHoraVuelta is DateTime localFechaHoraVuelta
                ? RideSchedule.InMadrid(localFechaHoraVuelta) : ToDateTimeOffset(t.FechaHoraVuelta),
            PlazasTotales = t.PlazasTotales,
            PlazasLibres = plazasLibres,
            DividirGastos = t.DividirGastos,
            ObservacionesConductor = t.ObservacionesConductor,
            FechaCreacion = ToDateTimeOffset(t.FechaCreacion),
            Solicitudes = t.SolicitudesTrayectos
                .OrderBy(s => s.FechaSolicitud)
                .Select(ToSolicitudTrayectoDto)
                .ToList()
        };
    }

    public static EventoDto ToEventoDto(Evento e)
    {
        var organizadorUser = e.IdorganizadorNavigation?.IdusuarioNavigation;
        var tipo = string.Equals(e.Tipo, "hackathon", StringComparison.OrdinalIgnoreCase)
            ? EventoTipo.Hackathon
            : EventoTipo.Evento;

        return new EventoDto
        {
            IdEvento = e.Idevento,
            Titulo = e.Titulo,
            Descripcion = e.Descripcion,
            Tipo = tipo,
            FechaHora = ToDateTimeOffset(e.FechaHora),
            FechaHoraFin = ToDateTimeOffset(e.FechaHoraFin),
            Ubicacion = e.Ubicacion,
            MaxPorGrupo = e.MaxPorGrupo,
            IdOrganizador = e.Idorganizador,
            NombreOrganizador = FullName(organizadorUser),
            FechaCreacion = ToDateTimeOffset(e.FechaCreacion),
            Categorias = e.EventoCategoria
                .Where(ec => ec.IdcategoriaNavigation is not null)
                .Select(ec => ToCategoriaDto(ec.IdcategoriaNavigation))
                .ToList(),
            Asistentes = e.EventoAsistentes
                .OrderBy(a => a.FechaInscripcion)
                .Select(ToAsistenteDto)
                .ToList(),
            Equipos = e.EquiposHackathons
                .OrderBy(eq => eq.FechaCreacion)
                .Select(ToEquipoDto)
                .ToList()
        };
    }

    public static EventoDetalleDto ToEventoDetalleDto(Evento e)
    {
        var baseDto = ToEventoDto(e);
        return new EventoDetalleDto
        {
            IdEvento = baseDto.IdEvento,
            Titulo = baseDto.Titulo,
            Descripcion = baseDto.Descripcion,
            Tipo = baseDto.Tipo,
            FechaHora = baseDto.FechaHora,
            FechaHoraFin = baseDto.FechaHoraFin,
            Ubicacion = baseDto.Ubicacion,
            MaxPorGrupo = baseDto.MaxPorGrupo,
            IdOrganizador = baseDto.IdOrganizador,
            NombreOrganizador = baseDto.NombreOrganizador,
            FechaCreacion = baseDto.FechaCreacion,
            Categorias = baseDto.Categorias,
            Asistentes = baseDto.Asistentes,
            Equipos = baseDto.Equipos,
            Trayectos = e.Trayectos
                .OrderBy(t => t.FechaHora)
                .Select(ToTrayectoDto)
                .ToList()
        };
    }

    public static NotificacionDto ToNotificacionDto(Notificacione n)
    {
        var emisorUser = n.IdcursosusuariosEmisorNavigation?.IdusuarioNavigation;

        var modo = string.Equals(n.ModoInteraccion, "interactiva", StringComparison.OrdinalIgnoreCase)
            ? NotificacionModoInteraccion.Interactiva
            : NotificacionModoInteraccion.Simple;

        var tipo = n.Tipo?.ToLowerInvariant() switch
        {
            "team_invite" => NotificacionTipo.Team_invite,
            "team_update" => NotificacionTipo.Team_update,
            "event_update" => NotificacionTipo.Event_update,
            "ride_request" => NotificacionTipo.Ride_request,
            "ride_update" => NotificacionTipo.Ride_update,
            _ => NotificacionTipo.Info
        };

        var estado = n.Estado?.ToLowerInvariant() switch
        {
            "pendiente" => NotificacionEstado.Pendiente,
            "aceptada" => NotificacionEstado.Aceptada,
            "rechazada" => NotificacionEstado.Rechazada,
            _ => NotificacionEstado.Info
        };

        if (estado == NotificacionEstado.Pendiente && ParticipationWindow.Ended(n))
        {
            estado = NotificacionEstado.Info;
            modo = NotificacionModoInteraccion.Simple;
        }

        return new NotificacionDto
        {
            IdNotificacion = n.Idnotificacion,
            IdCursosUsuariosDestino = n.IdcursosusuariosDestino,
            IdCursosUsuariosEmisor = n.IdcursosusuariosEmisor,
            NombreEmisor = emisorUser is null ? null : FullName(emisorUser),
            ModoInteraccion = modo,
            Tipo = tipo,
            IdEvento = n.Idevento,
            IdEquipo = n.Idequipo,
            IdTrayecto = n.Idtrayecto,
            Titulo = n.Titulo,
            Mensaje = n.Mensaje,
            Estado = estado,
            Leida = n.Leida,
            FechaCreacion = ToDateTimeOffset(n.FechaCreacion)
        };
    }

    public static HistorialActividadDto ToHistorialDto(HistorialActividad h)
    {
        var categoria = h.Categoria?.ToLowerInvariant() switch
        {
            "ride" => ActividadCategoria.Ride,
            "profile" => ActividadCategoria.Profile,
            _ => ActividadCategoria.Event
        };

        return new HistorialActividadDto
        {
            IdActividad = h.Idactividad,
            IdCursosUsuarios = h.Idcursosusuarios,
            Categoria = categoria,
            Titulo = h.Titulo,
            Detalle = h.Detalle,
            EtiquetaEstado = h.EtiquetaEstado,
            Tono = h.Tono,
            FechaRegistro = ToDateTimeOffset(h.FechaRegistro)
        };
    }

    // SQL Server mide nvarchar en unidades UTF-16. No partir pares sustitutos.
    private static string Limit(string text, int length)
    {
        if (text.Length <= length) return text;
        var end = length - 1;
        if (char.IsHighSurrogate(text[end - 1])) end--;
        return text[..end] + "…";
    }

    public static void AddActividad(
        AppDbContext db,
        int idCursosUsuarios,
        string categoria,
        string titulo,
        string detalle,
        string etiquetaEstado,
        string tono = "info")
    {
        if (idCursosUsuarios <= 0)
        {
            return;
        }

        db.HistorialActividads.Add(new HistorialActividad
        {
            Idcursosusuarios = idCursosUsuarios,
            Categoria = categoria,
            Titulo = Limit(titulo, 180),
            Detalle = Limit(detalle, 350),
            EtiquetaEstado = etiquetaEstado,
            Tono = tono,
            FechaRegistro = DateTime.UtcNow
        });
    }

    public static void AddNotificacion(
        AppDbContext db,
        int idDestino,
        int? idEmisor,
        string modoInteraccion,
        string tipo,
        string titulo,
        string mensaje,
        string estado = "info",
        int? idEvento = null,
        int? idEquipo = null,
        int? idTrayecto = null)
    {
        if (idDestino <= 0)
        {
            return;
        }

        db.Notificaciones.Add(new Notificacione
        {
            IdcursosusuariosDestino = idDestino,
            IdcursosusuariosEmisor = idEmisor is > 0 ? idEmisor : null,
            ModoInteraccion = modoInteraccion,
            Tipo = tipo,
            Idevento = idEvento,
            Idequipo = idEquipo,
            Idtrayecto = idTrayecto,
            Titulo = Limit(titulo, 150),
            Mensaje = Limit(mensaje, 500),
            Estado = estado,
            Leida = false,
            FechaCreacion = DateTime.UtcNow
        });
    }

    public static IQueryable<Evento> QueryEventosCompletos(AppDbContext db) =>
        db.Eventos
            .Include(e => e.IdorganizadorNavigation)
                .ThenInclude(cu => cu.IdusuarioNavigation)
            .Include(e => e.EventoCategoria)
                .ThenInclude(ec => ec.IdcategoriaNavigation)
            .Include(e => e.EventoAsistentes)
                .ThenInclude(a => a.IdcursosusuariosNavigation)
                    .ThenInclude(cu => cu.IdusuarioNavigation)
            .Include(e => e.EquiposHackathons)
                .ThenInclude(eq => eq.IdownerNavigation)
                    .ThenInclude(cu => cu.IdusuarioNavigation)
            .Include(e => e.EquiposHackathons)
                .ThenInclude(eq => eq.MiembrosEquipoHackathons)
                    .ThenInclude(m => m.IdcursosusuariosNavigation)
                        .ThenInclude(cu => cu.IdusuarioNavigation);

    public static IQueryable<Trayecto> QueryTrayectosCompletos(AppDbContext db) =>
        db.Trayectos
            .Include(t => t.IdeventoNavigation)
            .Include(t => t.IdconductorNavigation)
                .ThenInclude(cu => cu.IdusuarioNavigation)
            .Include(t => t.IdconductorNavigation)
                .ThenInclude(cu => cu.PerfilesCampus)
            .Include(t => t.SolicitudesTrayectos)
                .ThenInclude(s => s.IdpasajeroNavigation)
                    .ThenInclude(cu => cu.IdusuarioNavigation)
            .Include(t => t.SolicitudesTrayectos)
                .ThenInclude(s => s.IdpasajeroNavigation)
                    .ThenInclude(cu => cu.PerfilesCampus);
}
