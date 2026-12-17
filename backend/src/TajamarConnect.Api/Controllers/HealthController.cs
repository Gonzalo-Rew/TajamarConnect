using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TajamarConnect.Api.Data;
using TajamarConnect.Api.Generated;

namespace TajamarConnect.Api.Controllers;

[ApiController]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class HealthController(AppDbContext db) : HealthControllerBase
{
    public override async Task<ActionResult<HealthDto>> Health_Get(CancellationToken cancellationToken = default)
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(TimeSpan.FromSeconds(4));
        if (await db.Database.CanConnectAsync(timeout.Token))
            return Ok(new HealthDto { Database = HealthDtoDatabase.Connected });

        return StatusCode(StatusCodes.Status503ServiceUnavailable,
            new HealthDto { Database = HealthDtoDatabase.Unavailable });
    }
}
