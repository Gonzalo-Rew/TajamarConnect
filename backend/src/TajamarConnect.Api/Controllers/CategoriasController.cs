using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TajamarConnect.Api.Data;
using TajamarConnect.Api.Generated;
using TajamarConnect.Api.Services;

namespace TajamarConnect.Api.Controllers;

[ApiController]
public sealed class CategoriasController(AppDbContext db) : CategoriasControllerBase
{
    public override async Task<ActionResult<ICollection<CategoriaDto>>> Categorias_List(
        CancellationToken cancellationToken = default)
    {
        var items = await db.Categoria
            .AsNoTracking()
            .Where(c => c.Activa)
            .OrderBy(c => c.Nombre)
            .ToListAsync(cancellationToken);

        return Ok(items.Select(CampusDataMapper.ToCategoriaDto).ToList());
    }
}
