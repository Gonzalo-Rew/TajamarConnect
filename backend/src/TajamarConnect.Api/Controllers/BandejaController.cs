using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TajamarConnect.Api.Data;
using TajamarConnect.Api.Generated;
using TajamarConnect.Api.Services;

namespace TajamarConnect.Api.Controllers;

[ApiController]
public sealed class BandejaController(AppDbContext db, CampusAuthService authService) : BandejaControllerBase
{
    public override async Task<ActionResult<BandejaNotificacionesDto>> Bandeja_List(
        int? antesDe, Filtro? filtro, int? limite, CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null) return ProblemResults.Unauthorized();
        if (limite is < 1 or > 50 || antesDe is <= 0)
            return ProblemResults.BadRequest("Cursor o tamaño de página no válido.");

        var inbox = db.Notificaciones.AsNoTracking()
            .Where(n => n.IdcursosusuariosDestino == user.IdCursosUsuarios && user.IdCursosUsuarios > 0);
        var unread = await inbox.CountAsync(n => !n.Leida, cancellationToken);
        var query = filtro switch
        {
            Filtro.NoLeidas => inbox.Where(n => !n.Leida),
            Filtro.Pendientes => inbox.Where(n => n.ModoInteraccion == "interactiva" && n.Estado == "pendiente" &&
                (n.IdtrayectoNavigation != null
                    ? (n.IdtrayectoNavigation.TieneVuelta ? n.IdtrayectoNavigation.FechaHoraVuelta ?? n.IdtrayectoNavigation.FechaHora : n.IdtrayectoNavigation.FechaHora) > DateTime.UtcNow
                    : n.IdeventoNavigation != null && (n.IdeventoNavigation.FechaHoraFin ?? n.IdeventoNavigation.FechaHora) > DateTime.UtcNow)),
            _ => inbox
        };

        if (antesDe.HasValue) query = query.Where(n => n.Idnotificacion < antesDe.Value);
        var size = limite ?? 20;
        var rows = await query.Include(n => n.IdeventoNavigation).Include(n => n.IdtrayectoNavigation)
            .Include(n => n.IdcursosusuariosEmisorNavigation)
            .ThenInclude(cu => cu!.IdusuarioNavigation)
            .OrderByDescending(n => n.Idnotificacion)
            .Take(size + 1)
            .ToListAsync(cancellationToken);

        return Ok(new BandejaNotificacionesDto
        {
            TotalNoLeidas = unread,
            Items = rows.Take(size).Select(CampusDataMapper.ToNotificacionDto).ToList(),
            SiguienteAntesDe = rows.Count > size ? rows[size - 1].Idnotificacion : null
        });
    }
}
