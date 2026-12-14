using Microsoft.AspNetCore.Mvc;
using TajamarConnect.Api.Generated;
using TajamarConnect.Api.Services;

namespace TajamarConnect.Api.Controllers;

[ApiController]
public sealed class AuthController(CampusAuthService authService) : AuthControllerBase
{
    public override async Task<ActionResult<AuthSessionDto>> Auth_Login(
        LoginRequestDto body,
        CancellationToken cancellationToken = default)
    {
        var (token, user, error, statusCode) = await authService.LoginAsync(
            body.Email,
            body.Password,
            cancellationToken);

        if (token is null || user is null)
        {
            return statusCode == StatusCodes.Status400BadRequest
                ? ProblemResults.BadRequest(error ?? "Datos de acceso inválidos.")
                : ProblemResults.Unauthorized(error ?? "Credenciales inválidas.");
        }

        return Ok(new AuthSessionDto
        {
            Token = token,
            User = CampusAuthService.ToDto(user)
        });
    }

    public override Task<ActionResult<StatusMessageDto>> Auth_Logout(
        CancellationToken cancellationToken = default)
    {
        authService.RevokeToken(Request);
        return Task.FromResult<ActionResult<StatusMessageDto>>(Ok(new StatusMessageDto
        {
            Message = "Sesión cerrada correctamente."
        }));
    }

    public override async Task<ActionResult<AuthenticatedUserDto>> Auth_Me(
        CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null)
        {
            return ProblemResults.Unauthorized();
        }

        return Ok(CampusAuthService.ToDto(user));
    }
}
