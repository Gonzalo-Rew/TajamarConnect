using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TajamarConnect.Api.Data;
using TajamarConnect.Api.Data.Entities;
using TajamarConnect.Api.Generated;
using TajamarConnect.Api.Services;

namespace TajamarConnect.Api.Controllers;

[ApiController]
public sealed class EventosController(
    AppDbContext db,
    CampusAuthService authService) : EventosControllerBase
{
    public override async Task<ActionResult<ICollection<EventoDto>>> Eventos_List(
        int? mes,
        int? anio,
        EventoTipo? tipo,
        CancellationToken cancellationToken = default)
    {
        var query = CampusDataMapper.QueryEventosCompletos(db).AsNoTracking();

        if (mes is not null)
        {
            query = query.Where(e => e.FechaHora.Month == mes.Value);
        }

        if (anio is not null)
        {
            query = query.Where(e => e.FechaHora.Year == anio.Value);
        }

        if (tipo is not null)
        {
            var tipoWire = tipo == EventoTipo.Hackathon ? "hackathon" : "evento";
            query = query.Where(e => e.Tipo.ToLower() == tipoWire);
        }

        var entities = await query
            .OrderBy(e => e.FechaHora)
            .ToListAsync(cancellationToken);

        return Ok(entities.Select(CampusDataMapper.ToEventoDto).ToList());
    }

    public override async Task<ActionResult<EventoDetalleDto>> Eventos_GetById(
        int idEvento,
        CancellationToken cancellationToken = default)
    {
        var entity = await LoadEventoConTrayectosAsync(idEvento, cancellationToken);
        if (entity is null)
        {
            return ProblemResults.NotFound("No existe el evento solicitado.");
        }

        return Ok(CampusDataMapper.ToEventoDetalleDto(entity));
    }

    public override async Task<ActionResult<EventoDetalleDto>> Eventos_Create(
        CreateEventoRequestDto body,
        CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null)
        {
            return ProblemResults.Unauthorized();
        }

        if (user.IdCursosUsuarios <= 0)
        {
            return ProblemResults.BadRequest("El usuario no posee una matrícula activa para organizar eventos.");
        }

        var validationError = ValidateEventoPayload(
            body.Tipo,
            body.FechaHora,
            body.FechaHoraFin,
            body.MaxPorGrupo,
            body.CategoriaIds);

        if (validationError is not null)
        {
            return ProblemResults.BadRequest(validationError);
        }

        var isHackathon = body.Tipo == EventoTipo.Hackathon;

        await using var tx = await db.Database.BeginTransactionAsync(cancellationToken);

        var evento = new Evento
        {
            Titulo = body.Titulo.Trim(),
            Descripcion = body.Descripcion.Trim(),
            Tipo = isHackathon ? "hackathon" : "evento",
            FechaHora = CampusDataMapper.ToUtcDateTime(body.FechaHora),
            FechaHoraFin = CampusDataMapper.ToUtcDateTime(body.FechaHoraFin),
            Ubicacion = body.Ubicacion.Trim(),
            MaxPorGrupo = isHackathon ? body.MaxPorGrupo : null,
            Idorganizador = user.IdCursosUsuarios,
            FechaCreacion = DateTime.UtcNow
        };

        db.Eventos.Add(evento);
        await db.SaveChangesAsync(cancellationToken);

        if (!isHackathon && body.CategoriaIds is { Count: > 0 })
        {
            var distinctCatIds = body.CategoriaIds.Distinct().ToList();
            foreach (var idCat in distinctCatIds)
            {
                db.EventoCategoria.Add(new EventoCategorium
                {
                    Idevento = evento.Idevento,
                    Idcategoria = idCat
                });
            }
        }

        CampusDataMapper.AddActividad(
            db,
            user.IdCursosUsuarios,
            categoria: "event",
            titulo: $"Has creado {(isHackathon ? "el hackathon" : "el evento")}: {evento.Titulo}",
            detalle: $"{evento.Ubicacion} · {evento.FechaHora:dd/MM/yyyy HH:mm}",
            etiquetaEstado: "Organizador",
            tono: "success");

        await db.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);

        var reloaded = await LoadEventoConTrayectosAsync(evento.Idevento, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, CampusDataMapper.ToEventoDetalleDto(reloaded!));
    }

    public override async Task<ActionResult<EventoDetalleDto>> Eventos_Update(
        int idEvento,
        UpdateEventoRequestDto body,
        CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null)
        {
            return ProblemResults.Unauthorized();
        }

        if (!user.CanModerate() && await ParticipationWindow.EventEnded(db, idEvento, cancellationToken))
            return ProblemResults.Conflict("El evento ha finalizado.");


        var evento = await db.Eventos
            .Include(e => e.EventoCategoria)
            .Include(e => e.EventoAsistentes)
            .FirstOrDefaultAsync(e => e.Idevento == idEvento, cancellationToken);

        if (evento is null)
        {
            return ProblemResults.NotFound("No existe el evento solicitado.");
        }

        var isAdmin = user.CanModerate();
        if (evento.Idorganizador != user.IdCursosUsuarios && !isAdmin)
        {
            return ProblemResults.Forbidden("Solo el organizador o un moderador pueden editar este evento.");
        }

        var validationError = ValidateEventoPayload(
            body.Tipo,
            body.FechaHora,
            body.FechaHoraFin,
            body.MaxPorGrupo,
            body.CategoriaIds);

        if (validationError is not null)
        {
            return ProblemResults.BadRequest(validationError);
        }

        var isHackathon = body.Tipo == EventoTipo.Hackathon;

        await using var tx = await db.Database.BeginTransactionAsync(cancellationToken);

        evento.Titulo = body.Titulo.Trim();
        evento.Descripcion = body.Descripcion.Trim();
        evento.Tipo = isHackathon ? "hackathon" : "evento";
        evento.FechaHora = CampusDataMapper.ToUtcDateTime(body.FechaHora);
        evento.FechaHoraFin = CampusDataMapper.ToUtcDateTime(body.FechaHoraFin);
        evento.Ubicacion = body.Ubicacion.Trim();
        evento.MaxPorGrupo = isHackathon ? body.MaxPorGrupo : null;

        db.EventoCategoria.RemoveRange(evento.EventoCategoria);

        if (!isHackathon && body.CategoriaIds is { Count: > 0 })
        {
            foreach (var idCat in body.CategoriaIds.Distinct())
            {
                db.EventoCategoria.Add(new EventoCategorium
                {
                    Idevento = evento.Idevento,
                    Idcategoria = idCat
                });
            }
        }

        foreach (var asistente in evento.EventoAsistentes)
        {
            if (asistente.Idcursosusuarios == user.IdCursosUsuarios)
            {
                continue;
            }

            CampusDataMapper.AddNotificacion(
                db,
                idDestino: asistente.Idcursosusuarios,
                idEmisor: user.IdCursosUsuarios,
                modoInteraccion: "simple",
                tipo: "event_update",
                titulo: $"Evento actualizado: {evento.Titulo}",
                mensaje: $"Se han actualizado los detalles de «{evento.Titulo}».",
                estado: "info",
                idEvento: evento.Idevento);
        }

        await db.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);

        var reloaded = await LoadEventoConTrayectosAsync(evento.Idevento, cancellationToken);
        return Ok(CampusDataMapper.ToEventoDetalleDto(reloaded!));
    }

    public override async Task<IActionResult> Eventos_Delete(
        int idEvento,
        CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null)
        {
            return ProblemResults.Unauthorized();
        }

        if (!user.CanModerate() && await ParticipationWindow.EventEnded(db, idEvento, cancellationToken))
            return ProblemResults.Conflict("El evento ha finalizado.");


        await using var tx = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable, cancellationToken);
        var evento = await db.Eventos
            .Include(e => e.EventoCategoria)
            .Include(e => e.EventoAsistentes)
            .Include(e => e.EquiposHackathons)
            .Include(e => e.MiembrosEquipoHackathons)
            .AsSplitQuery()
            .Include(e => e.Trayectos).ThenInclude(t => t.SolicitudesTrayectos)
            .Include(e => e.Trayectos).ThenInclude(t => t.Notificaciones)
            .Include(e => e.EquiposHackathons).ThenInclude(eq => eq.Notificaciones)
            .Include(e => e.Notificaciones)
            .FirstOrDefaultAsync(e => e.Idevento == idEvento, cancellationToken);

        if (evento is null)
        {
            return ProblemResults.NotFound("No existe el evento solicitado.");
        }

        var isAdmin = user.CanModerate();
        if (evento.Idorganizador != user.IdCursosUsuarios && !isAdmin)
        {
            return ProblemResults.Forbidden("Solo el organizador o un moderador pueden eliminar este evento.");
        }

        var asistentesIds = evento.EventoAsistentes
            .Select(a => a.Idcursosusuarios)
            .Distinct()
            .ToList();

        var tituloEliminado = evento.Titulo;

        foreach (var ride in evento.Trayectos)
        {
            foreach (var notice in ride.Notificaciones.ToList())
            {
                notice.Idtrayecto = null;
                notice.ModoInteraccion = "simple";
                if (notice.Estado == "pendiente") notice.Estado = "info";
            }
            var recipients = ride.SolicitudesTrayectos.Where(s => s.Estado is "pendiente" or "aceptada")
                .Select(s => s.Idpasajero).Append(ride.Idconductor).Distinct();
            foreach (var recipient in recipients.Where(id => id != user.IdCursosUsuarios))
                CampusDataMapper.AddNotificacion(db, recipient, user.IdCursosUsuarios, "simple", "ride_update",
                    "Trayecto cancelado", $"Se ha eliminado el viaje de {ride.Origen} a {ride.Destino} al cancelar «{evento.Titulo}».", "info");
            db.SolicitudesTrayectos.RemoveRange(ride.SolicitudesTrayectos);
        }
        db.Trayectos.RemoveRange(evento.Trayectos.ToList());

        // Desvincular referencias en notificaciones previas para evitar conflicto de FK
        foreach (var notif in evento.Notificaciones.Union(evento.EquiposHackathons.SelectMany(eq => eq.Notificaciones)).ToList())
        {
            notif.Idevento = null;
            notif.Idequipo = null;
            if (notif.Estado == "pendiente" && notif.Idtrayecto is null)
            {
                notif.Estado = "info";
                notif.ModoInteraccion = "simple";
            }
        }

        db.MiembrosEquipoHackathons.RemoveRange(evento.MiembrosEquipoHackathons);
        db.EquiposHackathons.RemoveRange(evento.EquiposHackathons);
        db.EventoAsistentes.RemoveRange(evento.EventoAsistentes);
        db.EventoCategoria.RemoveRange(evento.EventoCategoria);
        db.Eventos.Remove(evento);

        foreach (var idAsistente in asistentesIds)
        {
            if (idAsistente == user.IdCursosUsuarios)
            {
                continue;
            }

            CampusDataMapper.AddNotificacion(
                db,
                idDestino: idAsistente,
                idEmisor: user.IdCursosUsuarios,
                modoInteraccion: "simple",
                tipo: "event_update",
                titulo: $"Evento cancelado: {tituloEliminado}",
                mensaje: $"El evento «{tituloEliminado}» ha sido cancelado y eliminado.",
                estado: "info");
        }

        CampusDataMapper.AddActividad(
            db,
            user.IdCursosUsuarios,
            categoria: "event",
            titulo: $"Has eliminado el evento: {tituloEliminado}",
            detalle: "El evento y sus registros dependientes se han eliminado.",
            etiquetaEstado: "Eliminado",
            tono: "danger");

        await db.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);

        return NoContent();
    }

    public override async Task<ActionResult<AsistenteEventoDto>> Eventos_Attend(
        int idEvento,
        CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null)
        {
            return ProblemResults.Unauthorized();
        }

        if (await ParticipationWindow.EventEnded(db, idEvento, cancellationToken))
            return ProblemResults.Conflict("El evento ha finalizado.");


        if (user.IdCursosUsuarios <= 0)
        {
            return ProblemResults.BadRequest("El usuario no posee una matrícula activa.");
        }

        var evento = await db.Eventos
            .AsNoTracking()
            .FirstOrDefaultAsync(e => e.Idevento == idEvento, cancellationToken);

        if (evento is null)
        {
            return ProblemResults.NotFound("No existe el evento solicitado.");
        }

        if (string.Equals(evento.Tipo, "hackathon", StringComparison.OrdinalIgnoreCase))
        {
            return ProblemResults.Conflict(
                "Para apuntarte a un hackathon, únete a un equipo o crea el tuyo.");
        }

        var existing = await db.EventoAsistentes
            .Include(a => a.IdcursosusuariosNavigation)
                .ThenInclude(cu => cu.IdusuarioNavigation)
            .FirstOrDefaultAsync(
                a => a.Idevento == idEvento && a.Idcursosusuarios == user.IdCursosUsuarios,
                cancellationToken);

        if (existing is not null)
        {
            return ProblemResults.Conflict("Ya estás inscrito en este evento.");
        }

        var asistencia = new EventoAsistente
        {
            Idevento = idEvento,
            Idcursosusuarios = user.IdCursosUsuarios,
            FechaInscripcion = DateTime.UtcNow
        };

        db.EventoAsistentes.Add(asistencia);

        CampusDataMapper.AddActividad(
            db,
            user.IdCursosUsuarios,
            categoria: "event",
            titulo: $"Te has inscrito en: {evento.Titulo}",
            detalle: $"{evento.Ubicacion} · {evento.FechaHora:dd/MM/yyyy HH:mm}",
            etiquetaEstado: "Inscrito",
            tono: "success");

        await db.SaveChangesAsync(cancellationToken);

        var loaded = await db.EventoAsistentes
            .AsNoTracking()
            .Include(a => a.IdcursosusuariosNavigation)
                .ThenInclude(cu => cu.IdusuarioNavigation)
            .FirstAsync(a => a.Idasistencia == asistencia.Idasistencia, cancellationToken);

        return Ok(CampusDataMapper.ToAsistenteDto(loaded));
    }

    public override async Task<IActionResult> Eventos_CancelAttendance(
        int idEvento,
        CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null)
        {
            return ProblemResults.Unauthorized();
        }

        if (await ParticipationWindow.EventEnded(db, idEvento, cancellationToken))
            return ProblemResults.Conflict("El evento ha finalizado.");


        var evento = await db.Eventos
            .AsNoTracking()
            .FirstOrDefaultAsync(e => e.Idevento == idEvento, cancellationToken);

        if (evento is null)
        {
            return ProblemResults.NotFound("No existe el evento solicitado.");
        }

        var asistencia = await db.EventoAsistentes
            .FirstOrDefaultAsync(
                a => a.Idevento == idEvento && a.Idcursosusuarios == user.IdCursosUsuarios,
                cancellationToken);

        if (asistencia is null)
        {
            return ProblemResults.NotFound("No estás inscrito en este evento.");
        }

        // Bloquear con 409 Conflict si el usuario es IDOWNER de un equipo en ese hackathon
        var isTeamOwner = await db.EquiposHackathons.AnyAsync(
            eq => eq.Idevento == idEvento && eq.Idowner == user.IdCursosUsuarios,
            cancellationToken);

        if (isTeamOwner)
        {
            return ProblemResults.Conflict(
                "No puedes cancelar tu asistencia mientras seas responsable de un equipo en este hackathon. Transfiere el liderazgo o elimina el equipo primero.");
        }

        var membresias = await db.MiembrosEquipoHackathons
            .Where(m => m.Idevento == idEvento && m.Idcursosusuarios == user.IdCursosUsuarios)
            .ToListAsync(cancellationToken);

        if (membresias.Count > 0)
        {
            db.MiembrosEquipoHackathons.RemoveRange(membresias);
        }

        db.EventoAsistentes.Remove(asistencia);

        CampusDataMapper.AddActividad(
            db,
            user.IdCursosUsuarios,
            categoria: "event",
            titulo: $"Has cancelado tu asistencia a: {evento.Titulo}",
            detalle: $"{evento.Ubicacion} · {evento.FechaHora:dd/MM/yyyy HH:mm}",
            etiquetaEstado: "Cancelado",
            tono: "warning");

        await db.SaveChangesAsync(cancellationToken);

        return NoContent();
    }

    private async Task<Evento?> LoadEventoConTrayectosAsync(int idEvento, CancellationToken cancellationToken) =>
        await CampusDataMapper.QueryEventosCompletos(db)
            .AsNoTracking()
            .Include(e => e.Trayectos)
                .ThenInclude(t => t.IdconductorNavigation)
                    .ThenInclude(cu => cu.IdusuarioNavigation)
            .Include(e => e.Trayectos)
                .ThenInclude(t => t.IdconductorNavigation)
                    .ThenInclude(cu => cu.PerfilesCampus)
            .Include(e => e.Trayectos)
                .ThenInclude(t => t.SolicitudesTrayectos)
                    .ThenInclude(s => s.IdpasajeroNavigation)
                        .ThenInclude(cu => cu.IdusuarioNavigation)
            .Include(e => e.Trayectos)
                .ThenInclude(t => t.SolicitudesTrayectos)
                    .ThenInclude(s => s.IdpasajeroNavigation)
                        .ThenInclude(cu => cu.PerfilesCampus)
            .FirstOrDefaultAsync(e => e.Idevento == idEvento, cancellationToken);

    private static string? ValidateEventoPayload(
        EventoTipo tipo,
        DateTimeOffset fechaHora,
        DateTimeOffset? fechaHoraFin,
        int? maxPorGrupo,
        ICollection<int>? categoriaIds)
    {
        if (fechaHoraFin is not null && fechaHoraFin.Value <= fechaHora)
        {
            return "La fecha y hora de finalización debe ser posterior al inicio.";
        }

        if (tipo == EventoTipo.Hackathon)
        {
            if (maxPorGrupo is null || maxPorGrupo.Value < 2)
            {
                return "En un hackathon, el aforo máximo por equipo es obligatorio y debe ser de al menos 2 miembros.";
            }

            if (categoriaIds is { Count: > 0 })
            {
                return "Un hackathon no admite categorías asociadas.";
            }
        }

        return null;
    }
}
