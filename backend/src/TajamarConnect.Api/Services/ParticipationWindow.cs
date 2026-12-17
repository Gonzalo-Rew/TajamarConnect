using Microsoft.EntityFrameworkCore;
using TajamarConnect.Api.Data;
using TajamarConnect.Api.Data.Entities;

namespace TajamarConnect.Api.Services;

internal static class ParticipationWindow
{
    internal static Task<bool> EventEnded(AppDbContext db, int id, CancellationToken ct) =>
        db.Eventos.AnyAsync(e => e.Idevento == id && (e.FechaHoraFin ?? e.FechaHora) <= DateTime.UtcNow, ct);

    internal static Task<bool> RideEnded(AppDbContext db, int id, CancellationToken ct) =>
        db.Trayectos.AnyAsync(t => t.Idtrayecto == id &&
            (t.TieneVuelta ? t.FechaHoraVuelta ?? t.FechaHora : t.FechaHora) <= DateTime.UtcNow, ct);

    internal static bool Ended(Notificacione notice)
    {
        if (notice.IdtrayectoNavigation is { } ride)
            return (ride.TieneVuelta ? ride.FechaHoraVuelta ?? ride.FechaHora : ride.FechaHora) <= DateTime.UtcNow;
        return notice.IdeventoNavigation is { } ev && (ev.FechaHoraFin ?? ev.FechaHora) <= DateTime.UtcNow;
    }
}
