using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TajamarConnect.Api.Data;
using TajamarConnect.Api.Data.Entities;
using TajamarConnect.Api.Generated;
using TajamarConnect.Api.Services;

namespace TajamarConnect.Api.Controllers;

[ApiController]
public sealed partial class EquiposController(
    AppDbContext db,
    CampusAuthService authService) : EquiposControllerBase
{
    public override async Task<ActionResult<EquipoHackathonDto>> Equipos_Create(
        int idEvento,
        CreateEquipoHackathonRequestDto body,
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
            .FirstOrDefaultAsync(e => e.Idevento == idEvento, cancellationToken);

        if (evento is null)
        {
            return ProblemResults.NotFound("No existe el hackathon solicitado.");
        }

        if (!string.Equals(evento.Tipo, "hackathon", StringComparison.OrdinalIgnoreCase))
        {
            return ProblemResults.BadRequest("Solo se pueden crear equipos en eventos de tipo hackathon.");
        }

        var maxAllowed = evento.MaxPorGrupo ?? body.MaxMiembros;
        if (body.MaxMiembros < 2 || body.MaxMiembros > maxAllowed)
        {
            return ProblemResults.BadRequest($"El aforo máximo del equipo debe estar entre 2 y {maxAllowed}.");
        }

        var alreadyConfirmed = await db.MiembrosEquipoHackathons.AnyAsync(
            m => m.Idevento == idEvento &&
                 m.Idcursosusuarios == user.IdCursosUsuarios &&
                 m.Estado == "confirmado",
            cancellationToken);

        if (alreadyConfirmed)
        {
            return ProblemResults.Conflict("Ya perteneces a un equipo confirmado en este hackathon.");
        }

        var invitedIds = (body.InvitedIds ?? [])
            .Where(id => id > 0 && id != user.IdCursosUsuarios)
            .Distinct()
            .ToList();

        if (1 + invitedIds.Count > body.MaxMiembros)
        {
            return ProblemResults.BadRequest("El número de invitados supera el aforo máximo permitido del equipo.");
        }

        await using var tx = await db.Database.BeginTransactionAsync(cancellationToken);

        // Asegurar inscripción del creador en EVENTO_ASISTENTES
        await EnsureAsistenciaAsync(idEvento, user.IdCursosUsuarios, cancellationToken);

        // Descartar otras invitaciones pendientes que tuviera el creador en este hackathon
        await DiscardOtherPendingInvitesAsync(idEvento, user.IdCursosUsuarios, exceptEquipoId: null, cancellationToken);

        var equipo = new EquiposHackathon
        {
            Idevento = idEvento,
            Nombre = body.Nombre.Trim(),
            IdeaProyecto = body.IdeaProyecto.Trim(),
            MaxMiembros = body.MaxMiembros,
            Idowner = user.IdCursosUsuarios,
            FechaCreacion = DateTime.UtcNow
        };

        db.EquiposHackathons.Add(equipo);
        await db.SaveChangesAsync(cancellationToken);

        // Creador como miembro confirmado
        db.MiembrosEquipoHackathons.Add(new MiembrosEquipoHackathon
        {
            Idequipo = equipo.Idequipo,
            Idevento = idEvento,
            Idcursosusuarios = user.IdCursosUsuarios,
            Estado = "confirmado",
            FechaCreacion = DateTime.UtcNow
        });

        // Invitados pendientes + notificación interactiva team_invite
        foreach (var invitedId in invitedIds)
        {
            var invitedAlreadyConfirmed = await db.MiembrosEquipoHackathons.AnyAsync(
                m => m.Idevento == idEvento &&
                     m.Idcursosusuarios == invitedId &&
                     m.Estado == "confirmado",
                cancellationToken);

            if (invitedAlreadyConfirmed)
            {
                continue;
            }

            db.MiembrosEquipoHackathons.Add(new MiembrosEquipoHackathon
            {
                Idequipo = equipo.Idequipo,
                Idevento = idEvento,
                Idcursosusuarios = invitedId,
                Estado = "pendiente",
                FechaCreacion = DateTime.UtcNow
            });

            CampusDataMapper.AddNotificacion(
                db,
                idDestino: invitedId,
                idEmisor: user.IdCursosUsuarios,
                modoInteraccion: "interactiva",
                tipo: "team_invite",
                titulo: $"Invitación al equipo «{equipo.Nombre}»",
                mensaje: $"{user.Nombre} te ha invitado a unirte al equipo «{equipo.Nombre}» en {evento.Titulo}.",
                estado: "pendiente",
                idEvento: idEvento,
                idEquipo: equipo.Idequipo);
        }

        CampusDataMapper.AddActividad(
            db,
            user.IdCursosUsuarios,
            categoria: "event",
            titulo: $"Has creado el equipo «{equipo.Nombre}»",
            detalle: $"Hackathon: {evento.Titulo}",
            etiquetaEstado: "Líder",
            tono: "success");

        await db.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);

        var loaded = await LoadEquipoAsync(equipo.Idequipo, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, CampusDataMapper.ToEquipoDto(loaded!));
    }

    public override async Task<ActionResult<EquipoHackathonDto>> Equipos_Update(
        int idEvento,
        int idEquipo,
        UpdateEquipoHackathonRequestDto body,
        CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null)
        {
            return ProblemResults.Unauthorized();
        }

        if (await ParticipationWindow.EventEnded(db, idEvento, cancellationToken))
        {
            if (!user.CanModerate()) return ProblemResults.Conflict("El evento ha finalizado.");
            // Moderation of archived teams never changes membership or sends invitations.
            body.MemberIds = null;
            body.InvitedIds = null;
        }


        var equipo = await db.EquiposHackathons
            .Include(eq => eq.IdeventoNavigation)
            .Include(eq => eq.MiembrosEquipoHackathons)
            .FirstOrDefaultAsync(eq => eq.Idequipo == idEquipo && eq.Idevento == idEvento, cancellationToken);

        if (equipo is null)
        {
            return ProblemResults.NotFound("No existe el equipo solicitado.");
        }

        if (equipo.Idowner != user.IdCursosUsuarios && !user.CanModerate())
        {
            return ProblemResults.Forbidden("Solo el responsable del equipo puede editarlo.");
        }

        var maxAllowed = equipo.IdeventoNavigation.MaxPorGrupo ?? body.MaxMiembros;
        if (body.MaxMiembros < 2 || body.MaxMiembros > maxAllowed)
        {
            return ProblemResults.BadRequest($"El aforo máximo del equipo debe estar entre 2 y {maxAllowed}.");
        }

        await using var tx = await db.Database.BeginTransactionAsync(cancellationToken);

        // Si se especifica memberIds, retirar miembros confirmados no incluidos (siempre conservando IDOWNER)
        if (body.MemberIds is not null)
        {
            var keepConfirmed = body.MemberIds.Append(equipo.Idowner).ToHashSet();
            var toRemoveConfirmed = equipo.MiembrosEquipoHackathons
                .Where(m => m.Estado == "confirmado" && !keepConfirmed.Contains(m.Idcursosusuarios))
                .ToList();

            if (toRemoveConfirmed.Count > 0)
            {
                db.MiembrosEquipoHackathons.RemoveRange(toRemoveConfirmed);
            }
        }

        var remainingConfirmedIds = equipo.MiembrosEquipoHackathons
            .Where(m => m.Estado == "confirmado" && (body.MemberIds is null || body.MemberIds.Contains(m.Idcursosusuarios) || m.Idcursosusuarios == equipo.Idowner))
            .Select(m => m.Idcursosusuarios)
            .ToHashSet();

        if (body.InvitedIds is not null)
        {
            var desiredInvited = body.InvitedIds
                .Where(id => id > 0 && !remainingConfirmedIds.Contains(id))
                .Distinct()
                .ToHashSet();

            var currentPending = equipo.MiembrosEquipoHackathons
                .Where(m => m.Estado == "pendiente")
                .ToList();

            // Retirar pendientes que ya no están en invitedIds y pasar sus notificaciones a info
            var removedPending = currentPending
                .Where(m => !desiredInvited.Contains(m.Idcursosusuarios))
                .ToList();

            foreach (var rem in removedPending)
            {
                db.MiembrosEquipoHackathons.Remove(rem);
                await MarkTeamInviteNotificationAsInfoAsync(idEquipo, rem.Idcursosusuarios, cancellationToken);
            }

            var existingPendingIds = currentPending
                .Select(m => m.Idcursosusuarios)
                .ToHashSet();

            var newInvites = desiredInvited
                .Where(id => !existingPendingIds.Contains(id))
                .ToList();

            var projectedTotal = remainingConfirmedIds.Count + (desiredInvited.Count - removedPending.Count(r => desiredInvited.Contains(r.Idcursosusuarios)));
            if (remainingConfirmedIds.Count + desiredInvited.Count > body.MaxMiembros)
            {
                return ProblemResults.Conflict("El total de miembros confirmados e invitaciones supera el aforo máximo del equipo.");
            }

            if (await PendingRequests(idEvento).AnyAsync(n => n.Idequipo == idEquipo &&
                n.IdcursosusuariosEmisor.HasValue && newInvites.Contains(n.IdcursosusuariosEmisor.Value), cancellationToken))
                return ProblemResults.Conflict("Resuelve la solicitud de acceso antes de invitar a esa persona.");

            foreach (var invitedId in newInvites)
            {
                db.MiembrosEquipoHackathons.Add(new MiembrosEquipoHackathon
                {
                    Idequipo = idEquipo,
                    Idevento = idEvento,
                    Idcursosusuarios = invitedId,
                    Estado = "pendiente",
                    FechaCreacion = DateTime.UtcNow
                });

                CampusDataMapper.AddNotificacion(
                    db,
                    idDestino: invitedId,
                    idEmisor: user.IdCursosUsuarios,
                    modoInteraccion: "interactiva",
                    tipo: "team_invite",
                    titulo: $"Invitación al equipo «{body.Nombre.Trim()}»",
                    mensaje: $"{user.Nombre} te ha invitado a unirte al equipo «{body.Nombre.Trim()}».",
                    estado: "pendiente",
                    idEvento: idEvento,
                    idEquipo: idEquipo);
            }
        }
        else if (remainingConfirmedIds.Count > body.MaxMiembros)
        {
            return ProblemResults.Conflict("El aforo máximo no puede ser menor que los miembros ya confirmados.");
        }

        equipo.Nombre = body.Nombre.Trim();
        equipo.IdeaProyecto = body.IdeaProyecto.Trim();
        equipo.MaxMiembros = body.MaxMiembros;

        CampusDataMapper.AddActividad(
            db,
            user.IdCursosUsuarios,
            categoria: "event",
            titulo: $"Has actualizado el equipo «{equipo.Nombre}»",
            detalle: equipo.IdeaProyecto,
            etiquetaEstado: "Actualizado",
            tono: "info");

        await db.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);

        var loaded = await LoadEquipoAsync(idEquipo, cancellationToken);
        return Ok(CampusDataMapper.ToEquipoDto(loaded!));
    }

    public override async Task<IActionResult> Equipos_Delete(
        int idEvento,
        int idEquipo,
        CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null)
        {
            return ProblemResults.Unauthorized();
        }

        if (!user.CanModerate() && await ParticipationWindow.EventEnded(db, idEvento, cancellationToken))
            return ProblemResults.Conflict("El evento ha finalizado.");


        var equipo = await db.EquiposHackathons
            .Include(eq => eq.MiembrosEquipoHackathons)
            .Include(eq => eq.Notificaciones)
            .FirstOrDefaultAsync(eq => eq.Idequipo == idEquipo && eq.Idevento == idEvento, cancellationToken);

        if (equipo is null)
        {
            return ProblemResults.NotFound("No existe el equipo solicitado.");
        }

        if (equipo.Idowner != user.IdCursosUsuarios && !user.CanModerate())
        {
            return ProblemResults.Forbidden("Solo el responsable del equipo puede eliminarlo.");
        }

        var nombreEquipo = equipo.Nombre;

        await using var tx = await db.Database.BeginTransactionAsync(cancellationToken);

        foreach (var notif in equipo.Notificaciones)
        {
            notif.Idequipo = null;
            if (notif.Estado == "pendiente") notif.Estado = "info";
            notif.ModoInteraccion = "simple";
            notif.Tipo = "info";
        }

        var memberIds = equipo.MiembrosEquipoHackathons
            .Select(m => m.Idcursosusuarios)
            .Distinct()
            .Where(id => id != user.IdCursosUsuarios)
            .ToList();

        foreach (var memberId in memberIds)
        {
            CampusDataMapper.AddNotificacion(
                db,
                idDestino: memberId,
                idEmisor: user.IdCursosUsuarios,
                modoInteraccion: "simple",
                tipo: "team_update",
                titulo: "Equipo eliminado",
                mensaje: $"El equipo «{nombreEquipo}» ha sido eliminado.",
                estado: "info",
                idEvento: idEvento);
        }

        db.MiembrosEquipoHackathons.RemoveRange(equipo.MiembrosEquipoHackathons);
        db.EquiposHackathons.Remove(equipo);

        CampusDataMapper.AddActividad(
            db,
            user.IdCursosUsuarios,
            categoria: "event",
            titulo: $"Has eliminado el equipo «{nombreEquipo}»",
            detalle: "El equipo y sus invitaciones han sido cancelados.",
            etiquetaEstado: "Eliminado",
            tono: "danger");

        await db.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);

        return NoContent();
    }

    public override async Task<ActionResult<EquipoHackathonDto>> Equipos_Join(
        int idEvento,
        int idEquipo,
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

        var equipo = await db.EquiposHackathons
            .Include(eq => eq.MiembrosEquipoHackathons)
            .FirstOrDefaultAsync(eq => eq.Idequipo == idEquipo && eq.Idevento == idEvento, cancellationToken);

        if (equipo is null)
        {
            return ProblemResults.NotFound("No existe el equipo solicitado.");
        }

        var alreadyConfirmedInEvent = await db.MiembrosEquipoHackathons.AnyAsync(
            m => m.Idevento == idEvento &&
                 m.Idcursosusuarios == user.IdCursosUsuarios &&
                 m.Estado == "confirmado",
            cancellationToken);

        if (alreadyConfirmedInEvent)
        {
            return ProblemResults.Conflict("Ya estás confirmado en un equipo para este hackathon.");
        }

        var existingMember = equipo.MiembrosEquipoHackathons
            .FirstOrDefault(m => m.Idcursosusuarios == user.IdCursosUsuarios);

        if (existingMember is null || existingMember.Estado != "pendiente")
        {
            return ProblemResults.Conflict(
                "Para unirte a un equipo debes tener una invitación pendiente.");
        }

        var confirmedCount = equipo.MiembrosEquipoHackathons.Count(m => m.Estado == "confirmado");
        if (confirmedCount >= equipo.MaxMiembros)
        {
            return ProblemResults.Conflict("El equipo no dispone de plazas libres.");
        }

        await using var tx = await db.Database.BeginTransactionAsync(cancellationToken);

        existingMember.Estado = "confirmado";

        await EnsureAsistenciaAsync(idEvento, user.IdCursosUsuarios, cancellationToken);
        await DiscardOtherPendingInvitesAsync(idEvento, user.IdCursosUsuarios, exceptEquipoId: idEquipo, cancellationToken);
        await MarkTeamInviteNotificationAsStateAsync(idEquipo, user.IdCursosUsuarios, "aceptada", cancellationToken);

        CampusDataMapper.AddNotificacion(
            db,
            idDestino: equipo.Idowner,
            idEmisor: user.IdCursosUsuarios,
            modoInteraccion: "simple",
            tipo: "team_update",
            titulo: $"Nuevo miembro en «{equipo.Nombre}»",
            mensaje: $"{user.Nombre} se ha unido a tu equipo «{equipo.Nombre}».",
            estado: "info",
            idEvento: idEvento,
            idEquipo: idEquipo);

        CampusDataMapper.AddActividad(
            db,
            user.IdCursosUsuarios,
            categoria: "event",
            titulo: $"Te has unido al equipo «{equipo.Nombre}»",
            detalle: equipo.IdeaProyecto,
            etiquetaEstado: "Miembro",
            tono: "success");

        await db.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);

        var loaded = await LoadEquipoAsync(idEquipo, cancellationToken);
        return Ok(CampusDataMapper.ToEquipoDto(loaded!));
    }

    public override async Task<IActionResult> Equipos_Leave(
        int idEvento,
        int idEquipo,
        CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null)
        {
            return ProblemResults.Unauthorized();
        }

        if (await ParticipationWindow.EventEnded(db, idEvento, cancellationToken))
            return ProblemResults.Conflict("El evento ha finalizado.");


        var equipo = await db.EquiposHackathons
            .Include(eq => eq.MiembrosEquipoHackathons)
            .FirstOrDefaultAsync(eq => eq.Idequipo == idEquipo && eq.Idevento == idEvento, cancellationToken);

        if (equipo is null)
        {
            return ProblemResults.NotFound("No existe el equipo solicitado.");
        }

        if (equipo.Idowner == user.IdCursosUsuarios)
        {
            return ProblemResults.Conflict(
                "El responsable del equipo no puede salir sin transferir antes el liderazgo o eliminar el equipo.");
        }

        var miembro = equipo.MiembrosEquipoHackathons
            .FirstOrDefault(m => m.Idcursosusuarios == user.IdCursosUsuarios);

        if (miembro is null)
        {
            return ProblemResults.NotFound("No perteneces a este equipo.");
        }

        db.MiembrosEquipoHackathons.Remove(miembro);

        CampusDataMapper.AddActividad(
            db,
            user.IdCursosUsuarios,
            categoria: "event",
            titulo: $"Has salido del equipo «{equipo.Nombre}»",
            detalle: equipo.IdeaProyecto,
            etiquetaEstado: "Salida",
            tono: "warning");

        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    public override async Task<ActionResult<EquipoHackathonDto>> Equipos_RespondInvitation(
        int idEvento,
        int idEquipo,
        RespondInvitationRequestDto body,
        CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null)
        {
            return ProblemResults.Unauthorized();
        }

        if (await ParticipationWindow.EventEnded(db, idEvento, cancellationToken))
            return ProblemResults.Conflict("El evento ha finalizado.");


        var equipo = await db.EquiposHackathons
            .Include(eq => eq.MiembrosEquipoHackathons)
            .FirstOrDefaultAsync(eq => eq.Idequipo == idEquipo && eq.Idevento == idEvento, cancellationToken);

        if (equipo is null)
        {
            return ProblemResults.NotFound("No existe el equipo solicitado.");
        }

        if (body.IdNotificacion is int noticeId)
        {
            var current = await db.Notificaciones
                .Where(n => n.Idequipo == idEquipo && n.Idevento == idEvento &&
                    n.IdcursosusuariosDestino == user.IdCursosUsuarios && n.Tipo == "team_invite" &&
                    n.Estado == "pendiente" && n.ModoInteraccion == "interactiva")
                .MaxAsync(n => (int?)n.Idnotificacion, cancellationToken);
            if (current != noticeId) return ProblemResults.Conflict("Esta invitación ya no está vigente.");
        }

        var invitacion = equipo.MiembrosEquipoHackathons.FirstOrDefault(
            m => m.Idcursosusuarios == user.IdCursosUsuarios && m.Estado == "pendiente");

        if (invitacion is null)
        {
            return ProblemResults.NotFound("No tienes ninguna invitación pendiente en este equipo.");
        }

        await using var tx = await db.Database.BeginTransactionAsync(cancellationToken);

        if (body.Decision == InvitationDecision.Accepted)
        {
            var alreadyConfirmedInEvent = await db.MiembrosEquipoHackathons.AnyAsync(
                m => m.Idevento == idEvento &&
                     m.Idcursosusuarios == user.IdCursosUsuarios &&
                     m.Estado == "confirmado",
                cancellationToken);

            if (alreadyConfirmedInEvent)
            {
                return ProblemResults.Conflict("Ya estás confirmado en otro equipo para este hackathon.");
            }

            var confirmedCount = equipo.MiembrosEquipoHackathons.Count(m => m.Estado == "confirmado");
            if (confirmedCount >= equipo.MaxMiembros)
            {
                return ProblemResults.Conflict("El equipo ya ha alcanzado su límite de miembros.");
            }

            invitacion.Estado = "confirmado";

            await EnsureAsistenciaAsync(idEvento, user.IdCursosUsuarios, cancellationToken);
            await DiscardOtherPendingInvitesAsync(idEvento, user.IdCursosUsuarios, exceptEquipoId: idEquipo, cancellationToken);
            await MarkTeamInviteNotificationAsStateAsync(idEquipo, user.IdCursosUsuarios, "aceptada", cancellationToken);

            CampusDataMapper.AddNotificacion(
                db,
                idDestino: equipo.Idowner,
                idEmisor: user.IdCursosUsuarios,
                modoInteraccion: "simple",
                tipo: "team_update",
                titulo: $"Invitación aceptada en «{equipo.Nombre}»",
                mensaje: $"{user.Nombre} ha aceptado tu invitación y se ha unido al equipo «{equipo.Nombre}».",
                estado: "info",
                idEvento: idEvento,
                idEquipo: idEquipo);

            CampusDataMapper.AddActividad(
                db,
                user.IdCursosUsuarios,
                categoria: "event",
                titulo: $"Has aceptado unirte al equipo «{equipo.Nombre}»",
                detalle: equipo.IdeaProyecto,
                etiquetaEstado: "Aceptada",
                tono: "success");
        }
        else
        {
            db.MiembrosEquipoHackathons.Remove(invitacion);
            await MarkTeamInviteNotificationAsStateAsync(idEquipo, user.IdCursosUsuarios, "rechazada", cancellationToken);

            CampusDataMapper.AddNotificacion(
                db,
                idDestino: equipo.Idowner,
                idEmisor: user.IdCursosUsuarios,
                modoInteraccion: "simple",
                tipo: "team_update",
                titulo: $"Invitación rechazada en «{equipo.Nombre}»",
                mensaje: $"{user.Nombre} ha rechazado la invitación al equipo «{equipo.Nombre}».",
                estado: "info",
                idEvento: idEvento,
                idEquipo: idEquipo);

            CampusDataMapper.AddActividad(
                db,
                user.IdCursosUsuarios,
                categoria: "event",
                titulo: $"Has rechazado la invitación al equipo «{equipo.Nombre}»",
                detalle: equipo.IdeaProyecto,
                etiquetaEstado: "Rechazada",
                tono: "warning");
        }

        await db.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);

        var loaded = await LoadEquipoAsync(idEquipo, cancellationToken);
        return Ok(CampusDataMapper.ToEquipoDto(loaded!));
    }

    public override async Task<IActionResult> Equipos_CancelInvitation(
        int idEvento,
        int idEquipo,
        int idCursosUsuarios,
        CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null)
        {
            return ProblemResults.Unauthorized();
        }

        if (await ParticipationWindow.EventEnded(db, idEvento, cancellationToken))
            return ProblemResults.Conflict("El evento ha finalizado.");


        var equipo = await db.EquiposHackathons
            .Include(eq => eq.MiembrosEquipoHackathons)
            .FirstOrDefaultAsync(eq => eq.Idequipo == idEquipo && eq.Idevento == idEvento, cancellationToken);

        if (equipo is null)
        {
            return ProblemResults.NotFound("No existe el equipo solicitado.");
        }

        if (equipo.Idowner != user.IdCursosUsuarios && !user.CanModerate())
        {
            return ProblemResults.Forbidden("Solo el responsable del equipo puede retirar invitaciones.");
        }

        var invitacion = equipo.MiembrosEquipoHackathons.FirstOrDefault(
            m => m.Idcursosusuarios == idCursosUsuarios && m.Estado == "pendiente");

        if (invitacion is null)
        {
            return ProblemResults.NotFound("No existe una invitación pendiente para ese usuario.");
        }

        db.MiembrosEquipoHackathons.Remove(invitacion);
        await MarkTeamInviteNotificationAsInfoAsync(idEquipo, idCursosUsuarios, cancellationToken);
        await db.SaveChangesAsync(cancellationToken);

        return NoContent();
    }

    public override async Task<ActionResult<EquipoHackathonDto>> Equipos_TransferOwner(
        int idEvento,
        int idEquipo,
        TransferOwnerRequestDto body,
        CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null)
        {
            return ProblemResults.Unauthorized();
        }

        if (await ParticipationWindow.EventEnded(db, idEvento, cancellationToken))
            return ProblemResults.Conflict("El evento ha finalizado.");


        var equipo = await db.EquiposHackathons
            .Include(eq => eq.MiembrosEquipoHackathons)
            .FirstOrDefaultAsync(eq => eq.Idequipo == idEquipo && eq.Idevento == idEvento, cancellationToken);

        if (equipo is null)
        {
            return ProblemResults.NotFound("No existe el equipo solicitado.");
        }

        if (equipo.Idowner != user.IdCursosUsuarios && !user.CanModerate())
        {
            return ProblemResults.Forbidden("Solo el responsable actual del equipo puede transferir el liderazgo.");
        }

        var nuevoOwnerMiembro = equipo.MiembrosEquipoHackathons.FirstOrDefault(
            m => m.Idcursosusuarios == body.NuevoOwnerIdCursosUsuarios && m.Estado == "confirmado");

        if (nuevoOwnerMiembro is null)
        {
            return ProblemResults.BadRequest("El nuevo responsable debe ser un miembro confirmado del equipo.");
        }

        equipo.Idowner = body.NuevoOwnerIdCursosUsuarios;
        foreach (var request in await PendingRequests(idEvento).Where(n => n.Idequipo == idEquipo).ToListAsync(cancellationToken))
        {
            request.IdcursosusuariosDestino = equipo.Idowner;
            request.Leida = false;
        }

        CampusDataMapper.AddNotificacion(
            db,
            idDestino: body.NuevoOwnerIdCursosUsuarios,
            idEmisor: user.IdCursosUsuarios,
            modoInteraccion: "simple",
            tipo: "team_update",
            titulo: $"Eres el nuevo responsable de «{equipo.Nombre}»",
            mensaje: $"{user.Nombre} te ha transferido el liderazgo del equipo «{equipo.Nombre}».",
            estado: "info",
            idEvento: idEvento,
            idEquipo: idEquipo);

        CampusDataMapper.AddActividad(
            db,
            user.IdCursosUsuarios,
            categoria: "event",
            titulo: $"Has transferido el liderazgo de «{equipo.Nombre}»",
            detalle: "El nuevo responsable ya puede gestionar el equipo.",
            etiquetaEstado: "Transferido",
            tono: "info");

        await db.SaveChangesAsync(cancellationToken);

        var loaded = await LoadEquipoAsync(idEquipo, cancellationToken);
        return Ok(CampusDataMapper.ToEquipoDto(loaded!));
    }

    private async Task<EquiposHackathon?> LoadEquipoAsync(int idEquipo, CancellationToken cancellationToken) =>
        await db.EquiposHackathons
            .AsNoTracking()
            .Include(eq => eq.IdownerNavigation)
                .ThenInclude(cu => cu.IdusuarioNavigation)
            .Include(eq => eq.MiembrosEquipoHackathons)
                .ThenInclude(m => m.IdcursosusuariosNavigation)
                    .ThenInclude(cu => cu.IdusuarioNavigation)
            .FirstOrDefaultAsync(eq => eq.Idequipo == idEquipo, cancellationToken);

    private async Task EnsureAsistenciaAsync(int idEvento, int idCursosUsuarios, CancellationToken cancellationToken)
    {
        var exists = await db.EventoAsistentes.AnyAsync(
            a => a.Idevento == idEvento && a.Idcursosusuarios == idCursosUsuarios,
            cancellationToken);

        if (!exists)
        {
            db.EventoAsistentes.Add(new EventoAsistente
            {
                Idevento = idEvento,
                Idcursosusuarios = idCursosUsuarios,
                FechaInscripcion = DateTime.UtcNow
            });
        }
    }

    private async Task DiscardOtherPendingInvitesAsync(
        int idEvento,
        int idCursosUsuarios,
        int? exceptEquipoId,
        CancellationToken cancellationToken)
    {
        foreach (var request in await PendingRequests(idEvento)
            .Where(n => n.IdcursosusuariosEmisor == idCursosUsuarios).ToListAsync(cancellationToken))
        {
            request.Estado = "info";
            request.ModoInteraccion = "simple";
        }

        var otherPendings = await db.MiembrosEquipoHackathons
            .Where(m =>
                m.Idevento == idEvento &&
                m.Idcursosusuarios == idCursosUsuarios &&
                m.Estado == "pendiente" &&
                (exceptEquipoId == null || m.Idequipo != exceptEquipoId.Value))
            .ToListAsync(cancellationToken);

        if (otherPendings.Count > 0)
        {
            foreach (var p in otherPendings)
            {
                await MarkTeamInviteNotificationAsInfoAsync(p.Idequipo, idCursosUsuarios, cancellationToken);
            }

            db.MiembrosEquipoHackathons.RemoveRange(otherPendings);
        }
    }

    private async Task MarkTeamInviteNotificationAsInfoAsync(
        int idEquipo,
        int idDestino,
        CancellationToken cancellationToken) =>
        await MarkTeamInviteNotificationAsStateAsync(idEquipo, idDestino, "info", cancellationToken);

    private async Task MarkTeamInviteNotificationAsStateAsync(
        int idEquipo,
        int idDestino,
        string newState,
        CancellationToken cancellationToken)
    {
        var notifications = await db.Notificaciones
            .Where(n =>
                n.Idequipo == idEquipo &&
                n.IdcursosusuariosDestino == idDestino &&
                n.Tipo == "team_invite" && n.Estado == "pendiente")
            .ToListAsync(cancellationToken);

        foreach (var n in notifications)
        {
            n.Estado = newState;
            if (newState is "aceptada" or "rechazada") n.Leida = true;
            n.ModoInteraccion = "simple";
        }
    }
}
