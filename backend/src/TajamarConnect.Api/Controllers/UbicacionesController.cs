using Microsoft.AspNetCore.Mvc;
using TajamarConnect.Api.Generated;
using TajamarConnect.Api.Services;

namespace TajamarConnect.Api.Controllers;

[ApiController]
public sealed class UbicacionesController(CampusAuthService auth, LocationSearch search) : UbicacionesControllerBase
{
    public override async Task<ActionResult<ICollection<UbicacionDto>>> Ubicaciones_Search(
        string q, CancellationToken cancellationToken = default)
    {
        if (await auth.ResolveCurrentUserAsync(Request, cancellationToken) is null)
            return ProblemResults.Unauthorized();
        var query = q.Trim();
        if (query.Length is < 3 or > 150) return ProblemResults.BadRequest("Introduce entre 3 y 150 caracteres.");
        var (status, items) = await search.SearchAsync(query, cancellationToken);
        if (status == 200) return Ok(items);
        return StatusCode(status, new ProblemDetailsDto
        {
            Status = status,
            Title = "Búsqueda de ubicaciones",
            Detail = status == 429 ? "Espera antes de buscar de nuevo." : "Buscador no disponible. Elige un punto en el mapa."
        });
    }
}
