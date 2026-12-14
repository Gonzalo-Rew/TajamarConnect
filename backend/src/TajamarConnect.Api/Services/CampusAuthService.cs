using System.Collections.Concurrent;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using TajamarConnect.Api.Data;
using TajamarConnect.Api.Data.Entities;
using TajamarConnect.Api.Generated;

namespace TajamarConnect.Api.Services;

public sealed record ResolvedSessionUser(
    int IdUsuario,
    int IdCursosUsuarios,
    string Nombre,
    string? Apellidos,
    string Email,
    string? Imagen,
    int? IdRole,
    string Role,
    bool Estado,
    CursoResumenDto? Curso,
    PerfilSateliteDto? Perfil);

public sealed class CampusAuthService(
    HttpClient httpClient,
    AppDbContext db,
    IConfiguration configuration)
{
    private const string DefaultLegacyBaseUrl = "https://apicharlasalumnostajamartesting2026.azurewebsites.net";

    private static readonly ConcurrentDictionary<string, (int IdUsuario, DateTimeOffset ExpiresAt)> TokenUserCache = new();
    private static readonly ConcurrentDictionary<string, DateTimeOffset> RevokedTokens = new();

    private string LegacyBaseUrl =>
        (configuration["ExternalAuth:BaseUrl"] ?? DefaultLegacyBaseUrl).TrimEnd('/');

    public async Task<(string? Token, ResolvedSessionUser? User, string? ErrorMessage, int StatusCode)> LoginAsync(
        string emailOrUserName,
        string password,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(emailOrUserName) || string.IsNullOrWhiteSpace(password))
        {
            return (null, null, "Debe indicar email y contraseña.", StatusCodes.Status400BadRequest);
        }

        var trimmedUser = emailOrUserName.Trim();

        using var request = new HttpRequestMessage(HttpMethod.Post, $"{LegacyBaseUrl}/api/Auth/Login")
        {
            Content = JsonContent.Create(new LegacyLoginRequest(trimmedUser, password))
        };

        using var response = await httpClient.SendAsync(request, cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            return (null, null, "Credenciales inválidas en el portal institucional.", StatusCodes.Status401Unauthorized);
        }

        var rawBody = await response.Content.ReadAsStringAsync(cancellationToken);
        var token = ExtractToken(rawBody);
        if (string.IsNullOrWhiteSpace(token))
        {
            return (null, null, "El portal institucional no devolvió un token válido.", StatusCodes.Status401Unauthorized);
        }

        RevokedTokens.TryRemove(token, out _);

        // Resolver usuario por email (o mediante /api/Usuarios/Perfil si inició con otro identificador)
        var userEntity = await db.Usuariostajamars
            .AsNoTracking()
            .Include(u => u.IdroleNavigation)
            .FirstOrDefaultAsync(u => u.Email != null && u.Email.ToLower() == trimmedUser.ToLower(), cancellationToken);

        if (userEntity is null)
        {
            var idFromLegacy = await FetchUserIdFromLegacyProfileAsync(token, cancellationToken);
            if (idFromLegacy is not null)
            {
                userEntity = await db.Usuariostajamars
                    .AsNoTracking()
                    .Include(u => u.IdroleNavigation)
                    .FirstOrDefaultAsync(u => u.Idusuario == idFromLegacy.Value, cancellationToken);
            }
        }

        if (userEntity is null)
        {
            return (null, null, "Usuario no encontrado en la base de datos del campus.", StatusCodes.Status401Unauthorized);
        }

        if (userEntity.Estado != true)
        {
            return (null, null, "La cuenta del usuario no está activa (ESTADO != 1).", StatusCodes.Status401Unauthorized);
        }

        TokenUserCache[token] = (userEntity.Idusuario, DateTimeOffset.UtcNow.AddHours(4));

        var hydrated = await HydrateUserAsync(userEntity, cancellationToken);
        return (token, hydrated, null, StatusCodes.Status200OK);
    }

    public void RevokeToken(HttpRequest httpRequest)
    {
        var token = ExtractBearerToken(httpRequest);
        if (!string.IsNullOrWhiteSpace(token))
        {
            RevokedTokens[token] = DateTimeOffset.UtcNow;
            TokenUserCache.TryRemove(token, out _);
        }
    }

    public async Task<ResolvedSessionUser?> ResolveCurrentUserAsync(
        HttpRequest httpRequest,
        CancellationToken cancellationToken)
    {
        var token = ExtractBearerToken(httpRequest);
        if (string.IsNullOrWhiteSpace(token))
        {
            return null;
        }

        if (RevokedTokens.ContainsKey(token))
        {
            return null;
        }

        int? idUsuario = null;
        if (TokenUserCache.TryGetValue(token, out var cached) && cached.ExpiresAt > DateTimeOffset.UtcNow)
        {
            idUsuario = cached.IdUsuario;
        }
        else
        {
            idUsuario = await FetchUserIdFromLegacyProfileAsync(token, cancellationToken);
            if (idUsuario is not null)
            {
                TokenUserCache[token] = (idUsuario.Value, DateTimeOffset.UtcNow.AddHours(4));
            }
        }

        if (idUsuario is null)
        {
            return null;
        }

        var userEntity = await db.Usuariostajamars
            .AsNoTracking()
            .Include(u => u.IdroleNavigation)
            .FirstOrDefaultAsync(u => u.Idusuario == idUsuario.Value, cancellationToken);

        if (userEntity is null || userEntity.Estado != true)
        {
            return null;
        }

        return await HydrateUserAsync(userEntity, cancellationToken);
    }

    public async Task<ResolvedSessionUser> HydrateUserByIdAsync(int idUsuario, CancellationToken cancellationToken)
    {
        var userEntity = await db.Usuariostajamars
            .AsNoTracking()
            .Include(u => u.IdroleNavigation)
            .FirstAsync(u => u.Idusuario == idUsuario, cancellationToken);

        return await HydrateUserAsync(userEntity, cancellationToken);
    }

    private async Task<ResolvedSessionUser> HydrateUserAsync(
        Usuariostajamar userEntity,
        CancellationToken cancellationToken)
    {
        var matriculas = await db.Cursosusuariostajamars
            .AsNoTracking()
            .Include(cu => cu.IdcursoNavigation)
            .Include(cu => cu.PerfilesCampus)
            .Where(cu => cu.Idusuario == userEntity.Idusuario)
            .ToListAsync(cancellationToken);

        // Priorizar la matrícula cuyo curso tenga ACTIVO = 1
        var matriculaActiva = matriculas
            .OrderByDescending(cu => cu.IdcursoNavigation?.Activo == true)
            .ThenByDescending(cu => cu.IdcursoNavigation?.Fechainicio)
            .ThenByDescending(cu => cu.Idcursosusuarios)
            .FirstOrDefault();

        var idCursosUsuarios = matriculaActiva?.Idcursosusuarios ?? 0;
        var cursoEntity = matriculaActiva?.IdcursoNavigation;
        var perfilEntity = matriculaActiva?.PerfilesCampus;

        CursoResumenDto? cursoDto = cursoEntity is null
            ? null
            : new CursoResumenDto
            {
                IdCurso = cursoEntity.Idcurso,
                Nombre = cursoEntity.Nombre ?? string.Empty,
                FechaInicio = cursoEntity.Fechainicio is null
                    ? null
                    : new DateTimeOffset(DateTime.SpecifyKind(cursoEntity.Fechainicio.Value, DateTimeKind.Utc)),
                FechaFin = cursoEntity.Fechafin is null
                    ? null
                    : new DateTimeOffset(DateTime.SpecifyKind(cursoEntity.Fechafin.Value, DateTimeKind.Utc)),
                Activo = cursoEntity.Activo == true
            };

        PerfilSateliteDto? perfilDto = idCursosUsuarios == 0
            ? null
            : new PerfilSateliteDto
            {
                IdPerfil = perfilEntity?.Idperfil,
                IdCursosUsuarios = idCursosUsuarios,
                Observaciones = perfilEntity?.Observaciones,
                Vehiculo = perfilEntity?.Vehiculo,
                FechaActualizacion = perfilEntity is null
                    ? null
                    : new DateTimeOffset(DateTime.SpecifyKind(perfilEntity.FechaActualizacion, DateTimeKind.Utc))
            };

        var roleName = userEntity.IdroleNavigation?.Role ?? "ALUMNO";

        return new ResolvedSessionUser(
            IdUsuario: userEntity.Idusuario,
            IdCursosUsuarios: idCursosUsuarios,
            Nombre: userEntity.Nombre ?? string.Empty,
            Apellidos: userEntity.Apellidos,
            Email: userEntity.Email ?? string.Empty,
            Imagen: userEntity.Imagen,
            IdRole: userEntity.Idrole,
            Role: roleName,
            Estado: userEntity.Estado == true,
            Curso: cursoDto,
            Perfil: perfilDto);
    }

    public static AuthenticatedUserDto ToDto(ResolvedSessionUser user) =>
        new()
        {
            IdUsuario = user.IdUsuario,
            IdCursosUsuarios = user.IdCursosUsuarios,
            Nombre = user.Nombre,
            Apellidos = user.Apellidos,
            Email = user.Email,
            Imagen = user.Imagen,
            IdRole = user.IdRole,
            Role = user.Role,
            Estado = user.Estado,
            Curso = user.Curso,
            Perfil = user.Perfil
        };

    private async Task<int?> FetchUserIdFromLegacyProfileAsync(string token, CancellationToken cancellationToken)
    {
        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Get, $"{LegacyBaseUrl}/api/Usuarios/Perfil");
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);

            using var response = await httpClient.SendAsync(request, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                return null;
            }

            using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
            using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);

            if (doc.RootElement.TryGetProperty("usuario", out var usuarioEl) &&
                usuarioEl.TryGetProperty("idUsuario", out var idEl) &&
                idEl.TryGetInt32(out var idUsuario))
            {
                return idUsuario;
            }

            if (doc.RootElement.TryGetProperty("idUsuario", out var rootIdEl) &&
                rootIdEl.TryGetInt32(out var rootIdUsuario))
            {
                return rootIdUsuario;
            }
        }
        catch
        {
            return null;
        }

        return null;
    }

    private static string? ExtractBearerToken(HttpRequest request)
    {
        var header = request.Headers.Authorization.FirstOrDefault();
        if (string.IsNullOrWhiteSpace(header))
        {
            return null;
        }

        const string prefix = "Bearer ";
        return header.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)
            ? header[prefix.Length..].Trim()
            : header.Trim();
    }

    private static string? ExtractToken(string rawBody)
    {
        if (string.IsNullOrWhiteSpace(rawBody))
        {
            return null;
        }

        var trimmed = rawBody.Trim();
        if (!trimmed.StartsWith('{'))
        {
            return trimmed.Trim('"');
        }

        try
        {
            using var doc = JsonDocument.Parse(trimmed);
            if (doc.RootElement.TryGetProperty("response", out var respProp) && respProp.ValueKind == JsonValueKind.String)
            {
                return respProp.GetString();
            }

            if (doc.RootElement.TryGetProperty("token", out var tokenProp) && tokenProp.ValueKind == JsonValueKind.String)
            {
                return tokenProp.GetString();
            }
        }
        catch
        {
            return null;
        }

        return null;
    }

    private sealed record LegacyLoginRequest(
        [property: JsonPropertyName("userName")] string UserName,
        [property: JsonPropertyName("password")] string Password);
}
