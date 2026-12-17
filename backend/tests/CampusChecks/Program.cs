using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using TajamarConnect.Api.Controllers;
using TajamarConnect.Api.Data;
using TajamarConnect.Api.Data.Entities;
using TajamarConnect.Api.Generated;
using TajamarConnect.Api.Services;
// Always use a new isolated SQL Server LocalDB catalog. Never read appsettings.
var rule = new RecurrenciaTrayectoDto { IdSerie = Guid.NewGuid(), Hasta = new(2027, 3, 29), DiasSemana = [1, 2, 3, 4, 5] };
var first = new DateTime(2027, 3, 26, 8, 0, 0);
var dates = RideSchedule.Expand(rule, first, first.AddHours(8), DateTime.UnixEpoch);
if (dates.Count != 2 || dates[0].Start.Hour != 7 || dates[1].Start.Hour != 6 || RideSchedule.InMadrid(dates[1].End.Value).Hour != 16)
    throw new Exception("La hora local cambia al pasar al horario de verano.");
rule.DiasSemana = [1, 2, 3, 4, 5, 6, 7];
rule.Hasta = DateOnly.FromDateTime(first.AddDays(89));
if (RideSchedule.Expand(rule, first, null, DateTime.UnixEpoch).Count != 90) throw new Exception("Límite de serie incorrecto");
foreach (var n in new[] { 90, -1 })
{
    rule.Hasta = DateOnly.FromDateTime(first.AddDays(n));
    try { RideSchedule.Expand(rule, first, null, DateTime.UnixEpoch); throw new Exception("Serie inválida aceptada"); } catch (ArgumentException) { }
}
Console.WriteLine("OK Recurrencia y horario de Madrid");
var name = "TajGestion" + Guid.NewGuid().ToString("N");
await using var db = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>().UseSqlServer($@"Server=(localdb)\MSSQLLocalDB;Database={name};Integrated Security=true;TrustServerCertificate=true").Options);
if (!await db.Database.EnsureCreatedAsync()) throw new Exception("Se esperaba una base de pruebas nueva.");
try
{
    var health = await new HealthController(db).Health_Get();
    if (health.Result is not OkObjectResult { Value: HealthDto { Database: HealthDtoDatabase.Connected } }) throw new Exception("Health");
    for (int i = 1; i <= 4; i++)
    {
        db.Add(new Rolescharlastajamar { Idrole = i, Role = i == 3 ? "PROFESOR" : i == 4 ? "ADMINISTRADOR" : "ALUMNO" });
        db.Add(new Usuariostajamar { Idusuario = i, Idrole = i, Estado = true, Nombre = "User" + i });
        db.Add(new Cursosusuariostajamar { Idusuario = i, Idcursosusuarios = i + 10 });
    }
    await db.SaveChangesAsync();
    var ev = new Evento { Idorganizador = 11, Titulo = "Test", Descripcion = "Test", Ubicacion = "Madrid", FechaHora = DateTime.UtcNow.AddDays(-1), Tipo = "hackathon", MaxPorGrupo = 4 };
    db.Add(ev); await db.SaveChangesAsync();
    var team = new EquiposHackathon { Idevento = ev.Idevento, Idowner = 11, Nombre = "Test", IdeaProyecto = "Test", MaxMiembros = 4 };
    db.Add(team);
    var ride = new Trayecto { Idevento = ev.Idevento, Idconductor = 11, Origen = "A", Destino = "B", ObservacionesConductor = "test", FechaHora = DateTime.UtcNow.AddDays(-1), PlazasTotales = 2 };
    db.Add(ride); await db.SaveChangesAsync();
    db.Add(new SolicitudesTrayecto { Idtrayecto = ride.Idtrayecto, Idpasajero = 12, Estado = "pendiente" });
    CampusDataMapper.AddNotificacion(db, 11, 12, "interactiva", "ride_request", "test", "test", "pendiente", idTrayecto: ride.Idtrayecto);
    await db.SaveChangesAsync();
    var auth = new CampusAuthService(new HttpClient(new Fake()), db, new ConfigurationBuilder().Build());
    T As<T>(T c, int id) where T : ControllerBase
    {
        db.ChangeTracker.Clear(); c.ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() };
        c.Request.Headers.Authorization = "Bearer " + id; return c;
    }
    void Check(IActionResult res, int code, [System.Runtime.CompilerServices.CallerLineNumber] int line = 0)
    {
        var actual = res is ObjectResult obj ? obj.StatusCode : ((StatusCodeResult)res).StatusCode;
        if (actual != code) throw new Exception($"Línea {line}: HTTP {actual}, esperado {code}");
    }
    var eq = new EquiposController(db, auth);
    var e = ev.Idevento; var t = team.Idequipo;
    var trips = new TrayectosController(db, auth);
    Check(await As(eq, 2).Equipos_RequestAccess(e, t), 409);
    Check(await As(eq, 3).Equipos_RequestAccess(e, t), 409);
    Check(await As(eq, 1).Equipos_Delete(e, t), 409);
    Check(await As(trips, 2).Trayectos_CancelMySolicitud(ride.Idtrayecto), 409);
    Check(await As(trips, 1).Trayectos_Delete(ride.Idtrayecto), 409);
    var inbox = As(new BandejaController(db, auth), 1);
    var result = await inbox.Bandeja_List(null, Filtro.Pendientes, null);
    if (((BandejaNotificacionesDto)((OkObjectResult)result.Result).Value).Items.Count != 0) throw new Exception("expired notice");
    var entity = await db.Eventos.FindAsync(e);
    entity.FechaHoraFin = DateTime.UtcNow.AddHours(2);
    await db.SaveChangesAsync();
    Check(await As(eq, 2).Equipos_RequestAccess(e, t), 204);
    Check(await As(eq, 2).Equipos_RequestAccess(e, t), 409);
    var n = await db.Notificaciones.SingleAsync(n => n.Tipo == "team_update");
    var body = new RespondInvitationRequestDto { IdNotificacion = n.Idnotificacion, Decision = InvitationDecision.Accepted };
    Check(await As(eq, 2).Equipos_RespondRequest(e, t, body), 403);
    Check(await As(eq, 1).Equipos_RespondRequest(e, t, body), 204);
    Check(await As(eq, 1).Equipos_RespondRequest(e, t, body), 409);
    if (!await db.EventoAsistentes.AnyAsync() || !await db.MiembrosEquipoHackathons.AnyAsync()) throw new Exception();
    var profile = new PerfilController(db, auth);
    Check(await As(profile, 2).Perfil_Moderate(11, new() { Vehiculo = "test" }), 403);
    Check(await As(profile, 4).Perfil_Moderate(11, new() { Vehiculo = "test" }), 204);
    var events = new EventosController(db, auth);
    Check(await As(events, 2).Eventos_Delete(e), 403);
    (await db.Eventos.FindAsync(e)).FechaHoraFin = null;
    await db.SaveChangesAsync();
    Check(await As(events, 1).Eventos_Delete(e), 409);
    Check(await As(events, 3).Eventos_Delete(e), 204);
    if (await db.Eventos.AnyAsync() || await db.Trayectos.AnyAsync() || await db.SolicitudesTrayectos.AnyAsync()) throw new Exception();
    Console.WriteLine("OK LocalDB");
}
finally { await db.Database.EnsureDeletedAsync(); }
class Fake : HttpMessageHandler { protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage req, CancellationToken ct) => Task.FromResult(new HttpResponseMessage(System.Net.HttpStatusCode.OK) { Content = new StringContent("{\"idUsuario\":" + req.Headers.Authorization.Parameter + "}") }); }
