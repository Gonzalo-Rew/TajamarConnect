using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TajamarConnect.Api.Data.Entities;
using TajamarConnect.Api.Generated;
using TajamarConnect.Api.Services;

namespace TajamarConnect.Api.Controllers;

public sealed partial class EquiposController
{
    private IQueryable<Notificacione> PendingRequests(int eventId) =>
        db.Notificaciones.Where(n => n.Idevento == eventId && n.Idequipo != null &&
            n.Tipo == "team_update" && n.ModoInteraccion == "interactiva" && n.Estado == "pendiente");

    public override async Task<ActionResult<ICollection<NotificacionDto>>> Equipos_ListRequests(
        int idEvento, CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null) return ProblemResults.Unauthorized();
        if (await ParticipationWindow.EventEnded(db, idEvento, cancellationToken))
            return Ok(Array.Empty<NotificacionDto>());
        var query = PendingRequests(idEvento);
        if (!user.CanModerate())
            query = query.Where(n => n.IdcursosusuariosEmisor == user.IdCursosUsuarios ||
                n.IdequipoNavigation!.Idowner == user.IdCursosUsuarios);
        var items = await query.AsNoTracking().Include(n => n.IdcursosusuariosEmisorNavigation)
            .ThenInclude(cu => cu!.IdusuarioNavigation).ToListAsync(cancellationToken);
        return Ok(items.Select(CampusDataMapper.ToNotificacionDto).ToList());
    }

    public override async Task<IActionResult> Equipos_RequestAccess(
        int idEvento, int idEquipo, CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null) return ProblemResults.Unauthorized();

        if (await ParticipationWindow.EventEnded(db, idEvento, cancellationToken))
            return ProblemResults.Conflict("El evento ha finalizado.");

        var me = user.IdCursosUsuarios;
        if (me <= 0) return ProblemResults.BadRequest("Necesitas una matrícula activa.");

        await using var tx = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable, cancellationToken);
        var team = await db.EquiposHackathons.Include(t => t.MiembrosEquipoHackathons)
            .FirstOrDefaultAsync(t => t.Idequipo == idEquipo && t.Idevento == idEvento &&
                t.IdeventoNavigation.Tipo == "hackathon", cancellationToken);
        if (team is null) return ProblemResults.NotFound("Equipo no disponible.");
        if (team.MiembrosEquipoHackathons.Count >= team.MaxMiembros)
            return ProblemResults.Conflict("No quedan plazas en este equipo.");
        if (await db.MiembrosEquipoHackathons.AnyAsync(m => m.Idevento == idEvento &&
            m.Idcursosusuarios == me && (m.Estado == "confirmado" || m.Idequipo == idEquipo), cancellationToken))
            return ProblemResults.Conflict("Ya tienes equipo o una invitación a este equipo.");
        if (await PendingRequests(idEvento).AnyAsync(n => n.Idequipo == idEquipo &&
            n.IdcursosusuariosEmisor == me, cancellationToken))
            return ProblemResults.Conflict("Ya tienes una solicitud pendiente.");
        CampusDataMapper.AddNotificacion(db, team.Idowner, me, "interactiva", "team_update",
            "Solicitud de acceso al equipo", $"{user.Nombre} solicita unirse a «{team.Nombre}».",
            "pendiente", idEvento, idEquipo);
        await db.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);
        return NoContent();
    }

    public override async Task<IActionResult> Equipos_RespondRequest(
        int idEvento, int idEquipo, RespondInvitationRequestDto body, CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null) return ProblemResults.Unauthorized();

        if (await ParticipationWindow.EventEnded(db, idEvento, cancellationToken))
            return ProblemResults.Conflict("El evento ha finalizado.");

        if (body.IdNotificacion is not int noticeId) return ProblemResults.BadRequest("Falta el identificador de solicitud.");
        await using var tx = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable, cancellationToken);
        var team = await db.EquiposHackathons.Include(t => t.MiembrosEquipoHackathons)
            .FirstOrDefaultAsync(t => t.Idequipo == idEquipo && t.Idevento == idEvento, cancellationToken);
        if (team is null) return ProblemResults.NotFound("Equipo no disponible.");
        if (team.Idowner != user.IdCursosUsuarios && !user.CanModerate())
            return ProblemResults.Forbidden("No puedes gestionar este equipo.");
        var request = await PendingRequests(idEvento).FirstOrDefaultAsync(n => n.Idnotificacion == noticeId &&
            n.Idequipo == idEquipo && n.IdcursosusuariosDestino == team.Idowner, cancellationToken);
        if (request?.IdcursosusuariosEmisor is not int applicant)
            return ProblemResults.Conflict("La solicitud ya no está pendiente.");

        var accept = body.Decision == InvitationDecision.Accepted;
        if (accept)
        {
            if (team.MiembrosEquipoHackathons.Count >= team.MaxMiembros)
                return ProblemResults.Conflict("El equipo ya está completo.");
            if (await db.MiembrosEquipoHackathons.AnyAsync(m => m.Idevento == idEvento &&
                m.Idcursosusuarios == applicant && (m.Estado == "confirmado" || m.Idequipo == idEquipo), cancellationToken))
                return ProblemResults.Conflict("La persona ya tiene equipo o invitación.");
            await DiscardOtherPendingInvitesAsync(idEvento, applicant, idEquipo, cancellationToken);
            await EnsureAsistenciaAsync(idEvento, applicant, cancellationToken);
            db.MiembrosEquipoHackathons.Add(new MiembrosEquipoHackathon
            {
                Idequipo = idEquipo, Idevento = idEvento, Idcursosusuarios = applicant,
                Estado = "confirmado", FechaCreacion = DateTime.UtcNow
            });
        }
        request.Estado = accept ? "aceptada" : "rechazada";
        request.Leida = true;
        request.ModoInteraccion = "simple";
        CampusDataMapper.AddNotificacion(db, applicant, user.IdCursosUsuarios, "simple", "team_update",
            $"Solicitud {request.Estado}", $"Tu solicitud para «{team.Nombre}» ha sido {request.Estado}.",
            "info", idEvento, idEquipo);
        await db.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);
        return NoContent();
    }
}
