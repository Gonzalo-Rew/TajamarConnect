using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Caching.Memory;
using TajamarConnect.Api.Generated;

namespace TajamarConnect.Api.Services;

// Una instancia por aplicación. En despliegues con varias réplicas configurar un proxy común.
public sealed class LocationSearch(IHttpClientFactory clients, IConfiguration configuration, IWebHostEnvironment host)
{
    private readonly MemoryCache cache = new(new MemoryCacheOptions { SizeLimit = 512 });
    private readonly SemaphoreSlim gate = new(1, 1);
    private long nextRequest;

    private sealed record Place(
        [property: JsonPropertyName("display_name")] string? Label,
        [property: JsonPropertyName("lat")] string? Latitude,
        [property: JsonPropertyName("lon")] string? Longitude);

    public async Task<(int Status, List<UbicacionDto>? Results)> SearchAsync(string query, CancellationToken ct)
    {
        var endpoint = configuration["Locations:SearchUrl"] ??
            (host.IsDevelopment() ? "https://nominatim.openstreetmap.org/search" : null);
        if (string.IsNullOrWhiteSpace(endpoint)) return (503, null);
        var key = query.ToUpperInvariant();
        if (cache.TryGetValue(key, out List<UbicacionDto>? cached)) return (200, cached);
        if (!await gate.WaitAsync(0, ct)) return (429, null);
        try
        {
            if (Environment.TickCount64 < nextRequest) return (429, null);
            nextRequest = Environment.TickCount64 + 1100;
            using var client = clients.CreateClient("Locations");
            var url = $"{endpoint}?format=jsonv2&limit=5&accept-language=es&q={Uri.EscapeDataString(query)}";
            using var response = await client.GetAsync(url, ct);
            if ((int)response.StatusCode == 429)
            {
                nextRequest = Environment.TickCount64 + 60000;
                return (429, null);
            }
            if (!response.IsSuccessStatusCode) return (503, null);
            var places = await response.Content.ReadFromJsonAsync<List<Place>>(ct);
            if (places is null) return (503, null);
            List<UbicacionDto> rows = [];
            foreach (var place in places.Take(5))
            {
                if (string.IsNullOrWhiteSpace(place.Label) ||
                    !double.TryParse(place.Latitude, CultureInfo.InvariantCulture, out var lat) ||
                    !double.TryParse(place.Longitude, CultureInfo.InvariantCulture, out var lon) ||
                    !new RideLocation("point", lat, lon).Valid) continue;
                var label = place.Label;
                if (label.Length > 150) label = label[..(char.IsHighSurrogate(label[148]) ? 148 : 149)] + "…";
                rows.Add(new UbicacionDto { Etiqueta = label, Latitud = lat, Longitud = lon });
            }
            cache.Set(key, rows, new MemoryCacheEntryOptions().SetSize(1).SetAbsoluteExpiration(TimeSpan.FromHours(12)));
            return (200, rows);
        }
        catch (Exception ex) when (ex is HttpRequestException or JsonException or NotSupportedException ||
                                    ex is OperationCanceledException && !ct.IsCancellationRequested)
        {
            return (503, null);
        }
        finally { gate.Release(); }
    }
}
