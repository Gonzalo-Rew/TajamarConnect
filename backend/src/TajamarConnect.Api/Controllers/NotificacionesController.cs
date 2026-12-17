using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TajamarConnect.Api.Data;
using TajamarConnect.Api.Generated;
using TajamarConnect.Api.Services;

namespace TajamarConnect.Api.Controllers;

[ApiController]
public sealed class NotificacionesController(
    AppDbContext db,
    CampusAuthService authService) : NotificacionesControllerBase
{
    public override async Task<ActionResult<BandejaNotificacionesDto>> Notificaciones_List(
        CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null)
        {
            return ProblemResults.Unauthorized();
        }

        if (user.IdCursosUsuarios <= 0)
        {
            return Ok(new BandejaNotificacionesDto
            {
                TotalNoLeidas = 0,
                Items = []
            });
        }

        var items = await db.Notificaciones
            .AsNoTracking()
            .Include(n => n.IdeventoNavigation).Include(n => n.IdtrayectoNavigation)
            .Include(n => n.IdcursosusuariosEmisorNavigation)
                .ThenInclude(cu => cu!.IdusuarioNavigation)
            .Where(n => n.IdcursosusuariosDestino == user.IdCursosUsuarios)
            .OrderByDescending(n => n.FechaCreacion)
            .ToListAsync(cancellationToken);

        var totalNoLeidas = items.Count(n => !n.Leida);

        return Ok(new BandejaNotificacionesDto
        {
            TotalNoLeidas = totalNoLeidas,
            Items = items.Select(CampusDataMapper.ToNotificacionDto).ToList()
        });
    }

    public override async Task<ActionResult<NotificacionDto>> Notificaciones_MarkRead(
        int idNotificacion,
        CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null)
        {
            return ProblemResults.Unauthorized();
        }

        var notif = await db.Notificaciones
            .Include(n => n.IdeventoNavigation).Include(n => n.IdtrayectoNavigation)
            .Include(n => n.IdcursosusuariosEmisorNavigation)
                .ThenInclude(cu => cu!.IdusuarioNavigation)
            .FirstOrDefaultAsync(
                n => n.Idnotificacion == idNotificacion &&
                     n.IdcursosusuariosDestino == user.IdCursosUsuarios,
                cancellationToken);

        if (notif is null)
        {
            return ProblemResults.NotFound("No existe la notificación solicitada.");
        }

        notif.Leida = true;
        await db.SaveChangesAsync(cancellationToken);

        return Ok(CampusDataMapper.ToNotificacionDto(notif));
    }

    public override async Task<ActionResult<StatusMessageDto>> Notificaciones_MarkAllRead(
        CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null)
        {
            return ProblemResults.Unauthorized();
        }

        var unread = await db.Notificaciones
            .Where(n => n.IdcursosusuariosDestino == user.IdCursosUsuarios && !n.Leida)
            .ToListAsync(cancellationToken);

        foreach (var n in unread)
        {
            n.Leida = true;
        }

        if (unread.Count > 0)
        {
            await db.SaveChangesAsync(cancellationToken);
        }

        return Ok(new StatusMessageDto
        {
            Message = "Todas las notificaciones han sido marcadas como leídas."
        });
    }

    public override async Task<IActionResult> Notificaciones_Delete(
        int idNotificacion,
        CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null)
        {
            return ProblemResults.Unauthorized();
        }

        var notif = await db.Notificaciones
            .FirstOrDefaultAsync(
                n => n.Idnotificacion == idNotificacion &&
                     n.IdcursosusuariosDestino == user.IdCursosUsuarios &&
                !(n.Tipo == "team_update" && n.Estado == "pendiente" && n.IdeventoNavigation != null &&
                  (n.IdeventoNavigation.FechaHoraFin ?? n.IdeventoNavigation.FechaHora) > DateTime.UtcNow),
                cancellationToken);

        if (notif is null)
        {
            return ProblemResults.NotFound("No existe la notificación solicitada.");
        }

        db.Notificaciones.Remove(notif);
        await db.SaveChangesAsync(cancellationToken);

        return NoContent();
    }

    public override async Task<IActionResult> Notificaciones_DeleteAll(
        CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null)
        {
            return ProblemResults.Unauthorized();
        }

        var items = await db.Notificaciones
            .Where(n => n.IdcursosusuariosDestino == user.IdCursosUsuarios &&
                !(n.Tipo == "team_update" && n.Estado == "pendiente" && n.IdeventoNavigation != null &&
                  (n.IdeventoNavigation.FechaHoraFin ?? n.IdeventoNavigation.FechaHora) > DateTime.UtcNow))
            .ToListAsync(cancellationToken);

        if (items.Count > 0)
        {
            db.Notificaciones.RemoveRange(items);
            await db.SaveChangesAsync(cancellationToken);
        }

        return NoContent();
    }
}
