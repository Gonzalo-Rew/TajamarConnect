namespace TajamarConnect.Api.Services;

internal static class CampusPermissions
{
    internal static bool CanModerate(this ResolvedSessionUser user) =>
        user.Role.Trim().ToUpperInvariant() is "ADMINISTRADOR" or "PROFESOR";
}
