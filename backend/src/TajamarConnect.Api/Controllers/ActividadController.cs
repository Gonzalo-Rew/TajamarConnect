using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TajamarConnect.Api.Data;
using TajamarConnect.Api.Generated;
using TajamarConnect.Api.Services;

namespace TajamarConnect.Api.Controllers;

[ApiController]
public sealed class ActividadController(
    AppDbContext db,
    CampusAuthService authService) : ActividadControllerBase
{
    public override async Task<ActionResult<ICollection<HistorialActividadDto>>> Actividad_List(
        ActividadCategoria? categoria,
        CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null)
        {
            return ProblemResults.Unauthorized();
        }

        if (user.IdCursosUsuarios <= 0)
        {
            return Ok(Array.Empty<HistorialActividadDto>());
        }

        var query = db.HistorialActividads
            .AsNoTracking()
            .Where(h => h.Idcursosusuarios == user.IdCursosUsuarios);

        if (categoria is not null)
        {
            var catWire = categoria.Value switch
            {
                ActividadCategoria.Ride => "ride",
                ActividadCategoria.Profile => "profile",
                _ => "event"
            };
            query = query.Where(h => h.Categoria.ToLower() == catWire);
        }

        var list = await query
            .OrderByDescending(h => h.FechaRegistro)
            .ToListAsync(cancellationToken);

        return Ok(list.Select(CampusDataMapper.ToHistorialDto).ToList());
    }
}
