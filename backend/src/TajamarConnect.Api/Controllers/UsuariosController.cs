using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TajamarConnect.Api.Data;
using TajamarConnect.Api.Generated;
using TajamarConnect.Api.Services;

namespace TajamarConnect.Api.Controllers;

[ApiController]
public sealed class UsuariosController(
    AppDbContext db,
    CampusAuthService authService) : UsuariosControllerBase
{
    public override async Task<ActionResult<ICollection<UsuarioCampusDto>>> Usuarios_List(
        CancellationToken cancellationToken = default)
    {
        var currentUser = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (currentUser is null)
        {
            return ProblemResults.Unauthorized();
        }

        var matriculasActivas = await db.Cursosusuariostajamars
            .AsNoTracking()
            .Include(cu => cu.IdcursoNavigation)
            .Include(cu => cu.PerfilesCampus)
            .Include(cu => cu.IdusuarioNavigation)
                .ThenInclude(u => u!.IdroleNavigation)
            .Where(cu =>
                cu.IdcursoNavigation != null &&
                cu.IdcursoNavigation.Activo == true &&
                cu.IdusuarioNavigation != null &&
                cu.IdusuarioNavigation.Estado == true)
            .OrderBy(cu => cu.IdusuarioNavigation!.Nombre)
            .ThenBy(cu => cu.IdusuarioNavigation!.Apellidos)
            .ToListAsync(cancellationToken);

        var result = matriculasActivas
            .Select(cu =>
            {
                var u = cu.IdusuarioNavigation!;
                return new UsuarioCampusDto
                {
                    IdUsuario = u.Idusuario,
                    IdCursosUsuarios = cu.Idcursosusuarios,
                    Nombre = u.Nombre ?? string.Empty,
                    Apellidos = u.Apellidos,
                    Email = u.Email ?? string.Empty,
                    Imagen = u.Imagen,
                    Role = u.IdroleNavigation?.Role ?? "ALUMNO",
                    IdCurso = cu.Idcurso,
                    Curso = cu.IdcursoNavigation?.Nombre,
                    Observaciones = cu.PerfilesCampus?.Observaciones,
                    Vehiculo = cu.PerfilesCampus?.Vehiculo
                };
            })
            .ToList();

        return Ok(result);
    }
}
