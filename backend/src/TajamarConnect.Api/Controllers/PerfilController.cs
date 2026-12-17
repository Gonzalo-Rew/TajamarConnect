using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TajamarConnect.Api.Data;
using TajamarConnect.Api.Data.Entities;
using TajamarConnect.Api.Generated;
using TajamarConnect.Api.Services;

namespace TajamarConnect.Api.Controllers;

[ApiController]
public sealed class PerfilController(
    AppDbContext db,
    CampusAuthService authService) : PerfilControllerBase
{
    public override async Task<ActionResult<PerfilCompletoDto>> Perfil_Get(
        CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null)
        {
            return ProblemResults.Unauthorized();
        }

        var perfilCompleto = await BuildPerfilCompletoAsync(user, cancellationToken);
        return Ok(perfilCompleto);
    }

    public override async Task<ActionResult<PerfilCompletoDto>> Perfil_Update(
        UpdatePerfilRequestDto body,
        CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null)
        {
            return ProblemResults.Unauthorized();
        }

        if (user.IdCursosUsuarios <= 0)
        {
            return ProblemResults.BadRequest("No tienes una matrícula activa para realizar esta acción.");
        }

        await SaveProfileAsync(user.IdCursosUsuarios, body, cancellationToken);

        var refreshedUser = await authService.HydrateUserByIdAsync(user.IdUsuario, cancellationToken);
        var perfilCompleto = await BuildPerfilCompletoAsync(refreshedUser, cancellationToken);
        return Ok(perfilCompleto);
    }

    public override async Task<IActionResult> Perfil_Moderate(int idCursosUsuarios,
        UpdatePerfilRequestDto body, CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null) return ProblemResults.Unauthorized();
        if (!user.CanModerate()) return ProblemResults.Forbidden("No puedes editar otros perfiles.");
        if (!await db.Cursosusuariostajamars.AnyAsync(m => m.Idcursosusuarios == idCursosUsuarios, cancellationToken))
            return ProblemResults.NotFound("No existe la matrícula.");
        await SaveProfileAsync(idCursosUsuarios, body, cancellationToken);
        return NoContent();
    }

    private async Task SaveProfileAsync(int enrollment, UpdatePerfilRequestDto body, CancellationToken cancellationToken)
    {
        var perfil = await db.PerfilesCampuses
            .FirstOrDefaultAsync(p => p.Idcursosusuarios == enrollment, cancellationToken);

        if (perfil is null)
        {
            perfil = new PerfilesCampus
            {
                Idcursosusuarios = enrollment,
                Observaciones = body.Observaciones,
                Vehiculo = body.Vehiculo,
                FechaActualizacion = DateTime.UtcNow
            };
            db.PerfilesCampuses.Add(perfil);
        }
        else
        {
            perfil.Observaciones = body.Observaciones;
            perfil.Vehiculo = body.Vehiculo;
            perfil.FechaActualizacion = DateTime.UtcNow;
        }

        CampusDataMapper.AddActividad(
            db,
            enrollment,
            categoria: "profile",
            titulo: "Perfil de campus actualizado",
            detalle: "Se han actualizado las observaciones y/o el vehículo del perfil estudiantil.",
            etiquetaEstado: "Actualizado",
            tono: "info");

        await db.SaveChangesAsync(cancellationToken);
    }

    private async Task<PerfilCompletoDto> BuildPerfilCompletoAsync(
        ResolvedSessionUser user,
        CancellationToken cancellationToken)
    {
        var idCu = user.IdCursosUsuarios;

        var eventosInscritos = idCu > 0
            ? await db.EventoAsistentes.CountAsync(a => a.Idcursosusuarios == idCu, cancellationToken)
            : 0;

        var eventosOrganizados = idCu > 0
            ? await db.Eventos.CountAsync(e => e.Idorganizador == idCu, cancellationToken)
            : 0;

        var trayectosConductor = idCu > 0
            ? await db.Trayectos.CountAsync(t => t.Idconductor == idCu, cancellationToken)
            : 0;

        var trayectosPasajero = idCu > 0
            ? await db.SolicitudesTrayectos.CountAsync(
                s => s.Idpasajero == idCu && s.Estado == "aceptada",
                cancellationToken)
            : 0;

        return new PerfilCompletoDto
        {
            Usuario = CampusAuthService.ToDto(user),
            Contadores = new PerfilContadoresDto
            {
                EventosInscritos = eventosInscritos,
                EventosOrganizados = eventosOrganizados,
                TrayectosComoConductor = trayectosConductor,
                TrayectosComoPasajero = trayectosPasajero
            }
        };
    }
}
