using TajamarConnect.Api.Data.Entities;

namespace TajamarConnect.Api.Services;

internal readonly record struct RideLocation(string Label, double? Latitude, double? Longitude)
{
    public bool Missing => Latitude is null && Longitude is null;
    public bool Valid => !string.IsNullOrWhiteSpace(Label) && Label.Length <= 150 &&
        (Missing || (Latitude is >= -90 and <= 90 && Longitude is >= -180 and <= 180));

    private static decimal? Round(double? value) => value.HasValue
        ? Math.Round((decimal)value.Value, 6, MidpointRounding.AwayFromZero) : null;

    public static string? Apply(Trayecto ride, int? eventId, RideLocation start, RideLocation end, bool creating)
    {
        if (!start.Valid || !end.Valid) return "Comprueba los nombres y las coordenadas de ambos puntos.";
        bool keepStart = !creating && start.Missing && start.Label == ride.Origen;
        bool keepEnd = !creating && end.Missing && end.Label == ride.Destino;
        var a = keepStart ? (ride.OrigenLatitud, ride.OrigenLongitud) : (Round(start.Latitude), Round(start.Longitude));
        var b = keepEnd ? (ride.DestinoLatitud, ride.DestinoLongitud) : (Round(end.Latitude), Round(end.Longitude));
        bool unchanged = !creating && eventId == ride.Idevento && start.Label == ride.Origen && end.Label == ride.Destino &&
            a == (ride.OrigenLatitud, ride.OrigenLongitud) && b == (ride.DestinoLatitud, ride.DestinoLongitud);
        // Compatibilidad temporal con clientes anteriores que solo envían texto.
        bool legacy = creating && start.Missing && end.Missing;
        if (!legacy && !unchanged)
        {
            if (a.Item1 is null || b.Item1 is null) return "Confirma la salida y el destino.";
            if (eventId is null && a != Tajamar && b != Tajamar)
                return "Sin evento vinculado, la salida o el destino debe ser Tajamar.";
        }

        ride.Idevento = eventId;
        ride.Origen = a == Tajamar ? "Tajamar" : start.Label;
        ride.Destino = b == Tajamar ? "Tajamar" : end.Label;
        (ride.OrigenLatitud, ride.OrigenLongitud) = a;
        (ride.DestinoLatitud, ride.DestinoLongitud) = b;
        return null;
    }

    private static readonly (decimal, decimal) Tajamar = (40.396916m, -3.649841m);
}
