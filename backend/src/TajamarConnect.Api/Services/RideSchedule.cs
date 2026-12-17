using TajamarConnect.Api.Generated;

namespace TajamarConnect.Api.Services;

public static class RideSchedule
{
    private static readonly TimeZoneInfo Madrid = TimeZoneInfo.FindSystemTimeZoneById("Europe/Madrid");

    public static DateTimeOffset InMadrid(DateTime utc) =>
        TimeZoneInfo.ConvertTime(new DateTimeOffset(DateTime.SpecifyKind(utc, DateTimeKind.Utc)), Madrid);

    public static DateTime? ToUtc(DateTime local) =>
        Madrid.IsInvalidTime(local) ? null : TimeZoneInfo.ConvertTimeToUtc(local, Madrid);

    public static List<(DateTime Start, DateTime? End)> Expand(
        RecurrenciaTrayectoDto rule, DateTime start, DateTime? end, DateTime now)
    {
        if (rule.IdSerie == Guid.Empty || rule.DiasSemana is not { Count: >= 1 and <= 7 } ||
            rule.DiasSemana.Any(d => d < 1 || d > 7) ||
            rule.DiasSemana.Distinct().Count() != rule.DiasSemana.Count)
            throw new ArgumentException("Comprueba los días de la semana y el identificador.");

        var result = new List<(DateTime, DateTime?)>();
        int last = rule.Hasta.DayNumber - DateOnly.FromDateTime(start).DayNumber;
        for (int i = 0; i <= last; i++)
        {
            var day = start.AddDays(i);
            if (!rule.DiasSemana.Contains(day.DayOfWeek == DayOfWeek.Sunday ? 7 : (int)day.DayOfWeek))
                continue;
            if (result.Count == 90)
                throw new ArgumentException("Solo puedes publicar hasta 90 salidas a la vez.");
            var departure = ToUtc(day);
            var arrival = end.HasValue ? ToUtc(end.Value.AddDays(i)) : null;
            if (!departure.HasValue || departure.Value <= now ||
                (end.HasValue && (!arrival.HasValue || arrival.Value <= departure.Value)))
                throw new ArgumentException("Revisa las fechas y horas de Madrid. Cada salida debe ser futura y la vuelta posterior.");
            result.Add((departure.Value, arrival));
        }
        if (result.Count == 0) throw new ArgumentException("El intervalo no contiene ninguna salida.");
        return result;
    }
}
