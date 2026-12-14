using Microsoft.AspNetCore.Mvc;
using TajamarConnect.Api.Generated;

namespace TajamarConnect.Api.Controllers;

public static class ProblemResults
{
    public static ObjectResult BadRequest(string detail, string title = "Solicitud inválida") =>
        new(new ProblemDetailsDto { Title = title, Status = StatusCodes.Status400BadRequest, Detail = detail })
        {
            StatusCode = StatusCodes.Status400BadRequest
        };

    public static ObjectResult Unauthorized(string detail = "No autenticado o token inválido.") =>
        new(new ProblemDetailsDto { Title = "No autorizado", Status = StatusCodes.Status401Unauthorized, Detail = detail })
        {
            StatusCode = StatusCodes.Status401Unauthorized
        };

    public static ObjectResult Forbidden(string detail = "No tiene permisos para realizar esta acción.") =>
        new(new ProblemDetailsDto { Title = "Prohibido", Status = StatusCodes.Status403Forbidden, Detail = detail })
        {
            StatusCode = StatusCodes.Status403Forbidden
        };

    public static ObjectResult NotFound(string detail = "Recurso no encontrado.") =>
        new(new ProblemDetailsDto { Title = "No encontrado", Status = StatusCodes.Status404NotFound, Detail = detail })
        {
            StatusCode = StatusCodes.Status404NotFound
        };

    public static ObjectResult Conflict(string detail, string title = "Conflicto") =>
        new(new ProblemDetailsDto { Title = title, Status = StatusCodes.Status409Conflict, Detail = detail })
        {
            StatusCode = StatusCodes.Status409Conflict
        };
}
