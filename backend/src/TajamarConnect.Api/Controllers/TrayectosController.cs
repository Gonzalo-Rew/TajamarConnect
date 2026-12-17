using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TajamarConnect.Api.Data;
using TajamarConnect.Api.Data.Entities;
using TajamarConnect.Api.Generated;
using TajamarConnect.Api.Services;

namespace TajamarConnect.Api.Controllers;

[ApiController]
public sealed class TrayectosController(
    AppDbContext db,
    CampusAuthService authService) : TrayectosControllerBase
{
    public override async Task<ActionResult<ICollection<TrayectoDto>>> Trayectos_List(
        bool? disponibles,
        bool? dividirGastos,
        bool? mios,
        int? idEvento,
        string? q,
        CancellationToken cancellationToken = default)
    {
        var query = CampusDataMapper.QueryTrayectosCompletos(db).AsNoTracking();

        if (dividirGastos is not null)
        {
            query = query.Where(t => t.DividirGastos == dividirGastos.Value);
        }

        if (idEvento is not null)
        {
            query = query.Where(t => t.Idevento == idEvento.Value);
        }

        if (!string.IsNullOrWhiteSpace(q))
        {
            var term = q.Trim().ToLower();
            query = query.Where(t =>
                t.Origen.ToLower().Contains(term) ||
                t.Destino.ToLower().Contains(term) ||
                t.ObservacionesConductor.ToLower().Contains(term));
        }

        if (mios == true)
        {
            var currentUser = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
            if (currentUser is not null && currentUser.IdCursosUsuarios > 0)
            {
                var myId = currentUser.IdCursosUsuarios;
                query = query.Where(t =>
                    t.Idconductor == myId ||
                    t.SolicitudesTrayectos.Any(s => s.Idpasajero == myId));
            }
            else
            {
                return Ok(Array.Empty<TrayectoDto>());
            }
        }

        var list = await query
            .OrderBy(t => t.FechaHora)
            .ToListAsync(cancellationToken);

        var dtos = list
            .Select(CampusDataMapper.ToTrayectoDto)
            .Where(dto => disponibles != true || dto.PlazasLibres > 0)
            .ToList();

        return Ok(dtos);
    }

    public override async Task<ActionResult<TrayectoDto>> Trayectos_GetById(
        int idTrayecto,
        CancellationToken cancellationToken = default)
    {
        var entity = await CampusDataMapper.QueryTrayectosCompletos(db)
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.Idtrayecto == idTrayecto, cancellationToken);

        if (entity is null)
        {
            return ProblemResults.NotFound("No existe el trayecto solicitado.");
        }

        return Ok(CampusDataMapper.ToTrayectoDto(entity));
    }

    public override async Task<ActionResult<TrayectoDto>> Trayectos_Create(
        CreateTrayectoRequestDto body,
        CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null)
        {
            return ProblemResults.Unauthorized();
        }

        if (body.IdEvento is int linked && await ParticipationWindow.EventEnded(db, linked, cancellationToken))
            return ProblemResults.Conflict("No puedes vincular un viaje a un evento finalizado.");


        if (user.IdCursosUsuarios <= 0)
        {
            return ProblemResults.BadRequest("El usuario no posee una matrícula activa para publicar trayectos.");
        }

        if (body.TieneVuelta && (body.FechaHoraVuelta is null || body.FechaHoraVuelta.Value <= body.FechaHora))
        {
            return ProblemResults.BadRequest("Si el trayecto incluye vuelta, la fecha y hora de vuelta es obligatoria y debe ser posterior a la ida.");
        }

        if (body.PlazasTotales < 1)
        {
            return ProblemResults.BadRequest("El número de plazas debe ser al menos 1.");
        }

        var trayecto = new Trayecto
        {
            Idconductor = user.IdCursosUsuarios,
            FechaHora = CampusDataMapper.ToUtcDateTime(body.FechaHora),
            TieneVuelta = body.TieneVuelta,
            FechaHoraVuelta = body.TieneVuelta ? CampusDataMapper.ToUtcDateTime(body.FechaHoraVuelta) : null,
            PlazasTotales = body.PlazasTotales,
            DividirGastos = body.DividirGastos,
            ObservacionesConductor = body.ObservacionesConductor.Trim(),
            FechaCreacion = DateTime.UtcNow
        };

        if (body.IdEvento is int eventId && !await db.Eventos.AnyAsync(e => e.Idevento == eventId, cancellationToken))
            return ProblemResults.BadRequest("El evento seleccionado ya no existe.");

        var locationError = RideLocation.Apply(trayecto, body.IdEvento,
            new(body.Origen.Trim(), body.OrigenLatitud, body.OrigenLongitud),
            new(body.Destino.Trim(), body.DestinoLatitud, body.DestinoLongitud), creating: true);
        if (locationError is not null) return ProblemResults.BadRequest(locationError);

        if (body.Recurrencia is { } rule)
        {
            if (body.IdEvento.HasValue || body.PlazasTotales > 8 || trayecto.OrigenLatitud is null ||
                trayecto.DestinoLatitud is null)
                return ProblemResults.BadRequest("La serie requiere dos puntos confirmados, sin evento y de 1 a 8 plazas.");

            List<(DateTime Start, DateTime? End)> dates;
            try
            {
                dates = RideSchedule.Expand(rule, body.FechaHora.DateTime,
                    body.TieneVuelta ? body.FechaHoraVuelta?.DateTime : null, DateTime.UtcNow);
            }
            catch (ArgumentException ex)
            {
                return ProblemResults.BadRequest(ex.Message);
            }

            await using var tx = await db.Database.BeginTransactionAsync(cancellationToken);
            // Serialize attempts with the same publication key, including concurrent retries.
            var resource = $"trayectos:{rule.IdSerie:D}";
            await db.Database.ExecuteSqlInterpolatedAsync(
                $"DECLARE @rc int; EXEC @rc = sp_getapplock @Resource={resource}, @LockMode='Exclusive', @LockOwner='Transaction'; IF @rc < 0 THROW 51000, 'Series lock failed', 1;",
                cancellationToken);
            if (await db.Trayectos.AnyAsync(t => t.IdSerie == rule.IdSerie, cancellationToken))
                return ProblemResults.Conflict("Esta serie ya está publicada. Actualiza el listado.");

            trayecto.IdSerie = rule.IdSerie;
            foreach (var date in dates)
            {
                var ride = (Trayecto)db.Entry(trayecto).CurrentValues.ToObject();
                ride.FechaHora = date.Start;
                ride.FechaHoraVuelta = date.End;
                db.Trayectos.Add(ride);
            }
            CampusDataMapper.AddActividad(db, user.IdCursosUsuarios, categoria: "ride",
                titulo: $"Has publicado {dates.Count} trayectos",
                detalle: $"{trayecto.Origen} → {trayecto.Destino}",
                etiquetaEstado: "Conductor", tono: "success");
            await db.SaveChangesAsync(cancellationToken);
            var first = await CampusDataMapper.QueryTrayectosCompletos(db).AsNoTracking()
                .Where(t => t.IdSerie == rule.IdSerie).OrderBy(t => t.FechaHora).FirstAsync(cancellationToken);
            await tx.CommitAsync(cancellationToken);
            return StatusCode(StatusCodes.Status201Created, CampusDataMapper.ToTrayectoDto(first));
        }

        db.Trayectos.Add(trayecto);

        CampusDataMapper.AddActividad(
            db,
            user.IdCursosUsuarios,
            categoria: "ride",
            titulo: $"Has publicado un trayecto: {trayecto.Origen} -> {trayecto.Destino}",
            detalle: $"{trayecto.FechaHora:dd/MM/yyyy HH:mm} · {trayecto.PlazasTotales} plazas",
            etiquetaEstado: "Conductor",
            tono: "success");

        await db.SaveChangesAsync(cancellationToken);

        var loaded = await CampusDataMapper.QueryTrayectosCompletos(db)
            .AsNoTracking()
            .FirstAsync(t => t.Idtrayecto == trayecto.Idtrayecto, cancellationToken);

        return StatusCode(StatusCodes.Status201Created, CampusDataMapper.ToTrayectoDto(loaded));
    }

    public override async Task<ActionResult<TrayectoDto>> Trayectos_Update(
        int idTrayecto,
        UpdateTrayectoRequestDto body,
        CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null)
        {
            return ProblemResults.Unauthorized();
        }

        if (body.IdEvento is int linked && await ParticipationWindow.EventEnded(db, linked, cancellationToken)
            && !await db.Trayectos.AnyAsync(t => t.Idtrayecto == idTrayecto && t.Idevento == linked, cancellationToken))
            return ProblemResults.Conflict("No puedes vincular un viaje a un evento finalizado.");
        if (!user.CanModerate() && await ParticipationWindow.RideEnded(db, idTrayecto, cancellationToken))
            return ProblemResults.Conflict("El trayecto ha finalizado.");


        var trayecto = await db.Trayectos
            .Include(t => t.SolicitudesTrayectos)
            .FirstOrDefaultAsync(t => t.Idtrayecto == idTrayecto, cancellationToken);

        if (trayecto is null)
        {
            return ProblemResults.NotFound("No existe el trayecto solicitado.");
        }

        if (trayecto.Idconductor != user.IdCursosUsuarios && !user.CanModerate())
        {
            return ProblemResults.Forbidden("Solo el conductor del trayecto puede modificarlo.");
        }

        if (body.TieneVuelta && (body.FechaHoraVuelta is null || body.FechaHoraVuelta.Value <= body.FechaHora))
        {
            return ProblemResults.BadRequest("Si el trayecto incluye vuelta, la fecha y hora de vuelta es obligatoria y debe ser posterior a la ida.");
        }

        var acceptedCount = trayecto.SolicitudesTrayectos.Count(s => s.Estado == "aceptada");
        if (body.PlazasTotales < acceptedCount)
        {
            return ProblemResults.Conflict($"El número de plazas ({body.PlazasTotales}) no puede ser menor que las solicitudes ya aceptadas ({acceptedCount}).");
        }

        if (body.IdEvento is int eventId && !await db.Eventos.AnyAsync(e => e.Idevento == eventId, cancellationToken))
            return ProblemResults.BadRequest("El evento seleccionado ya no existe.");

        var locationError = RideLocation.Apply(trayecto, body.IdEvento,
            new(body.Origen.Trim(), body.OrigenLatitud, body.OrigenLongitud),
            new(body.Destino.Trim(), body.DestinoLatitud, body.DestinoLongitud), creating: false);
        if (locationError is not null) return ProblemResults.BadRequest(locationError);

        var start = trayecto.IdSerie.HasValue ? RideSchedule.ToUtc(body.FechaHora.DateTime)
            : CampusDataMapper.ToUtcDateTime(body.FechaHora);
        var end = body.TieneVuelta && body.FechaHoraVuelta is { } back
            ? (trayecto.IdSerie.HasValue ? RideSchedule.ToUtc(back.DateTime) : back.UtcDateTime) : (DateTime?)null;
        if (!start.HasValue || (body.TieneVuelta && (!end.HasValue || end <= start)))
            return ProblemResults.BadRequest("Comprueba las horas de salida y vuelta.");
        trayecto.FechaHora = start.Value;
        trayecto.TieneVuelta = body.TieneVuelta;
        trayecto.FechaHoraVuelta = end;
        trayecto.PlazasTotales = body.PlazasTotales;
        trayecto.DividirGastos = body.DividirGastos;
        trayecto.ObservacionesConductor = body.ObservacionesConductor.Trim();

        foreach (var solicitud in trayecto.SolicitudesTrayectos.Where(s => s.Estado is "pendiente" or "aceptada"))
        {
            CampusDataMapper.AddNotificacion(
                db,
                idDestino: solicitud.Idpasajero,
                idEmisor: user.IdCursosUsuarios,
                modoInteraccion: "simple",
                tipo: "ride_update",
                titulo: $"Trayecto modificado: {trayecto.Origen} -> {trayecto.Destino}",
                mensaje: $"{user.Nombre} ha actualizado los datos del trayecto {trayecto.Origen} -> {trayecto.Destino}.",
                estado: "info",
                idEvento: trayecto.Idevento,
                idTrayecto: trayecto.Idtrayecto);
        }

        CampusDataMapper.AddActividad(
            db,
            user.IdCursosUsuarios,
            categoria: "ride",
            titulo: $"Has modificado el trayecto: {trayecto.Origen} -> {trayecto.Destino}",
            detalle: $"{trayecto.FechaHora:dd/MM/yyyy HH:mm} · {trayecto.PlazasTotales} plazas",
            etiquetaEstado: "Modificado",
            tono: "info");

        await db.SaveChangesAsync(cancellationToken);

        var loaded = await CampusDataMapper.QueryTrayectosCompletos(db)
            .AsNoTracking()
            .FirstAsync(t => t.Idtrayecto == idTrayecto, cancellationToken);

        return Ok(CampusDataMapper.ToTrayectoDto(loaded));
    }

    public override async Task<IActionResult> Trayectos_Delete(
        int idTrayecto,
        CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null)
        {
            return ProblemResults.Unauthorized();
        }

        if (!user.CanModerate() && await ParticipationWindow.RideEnded(db, idTrayecto, cancellationToken))
            return ProblemResults.Conflict("El trayecto ha finalizado.");


        var trayecto = await db.Trayectos
            .Include(t => t.SolicitudesTrayectos)
            .Include(t => t.Notificaciones)
            .FirstOrDefaultAsync(t => t.Idtrayecto == idTrayecto, cancellationToken);

        if (trayecto is null)
        {
            return ProblemResults.NotFound("No existe el trayecto solicitado.");
        }

        if (trayecto.Idconductor != user.IdCursosUsuarios && !user.CanModerate())
        {
            return ProblemResults.Forbidden("Solo el conductor del trayecto puede cancelarlo o eliminarlo.");
        }

        var pasajerosAfectados = trayecto.SolicitudesTrayectos
            .Where(s => s.Estado is "pendiente" or "aceptada")
            .Select(s => s.Idpasajero)
            .Distinct()
            .ToList();

        var resumenTrayecto = $"{trayecto.Origen} -> {trayecto.Destino}";

        await using var tx = await db.Database.BeginTransactionAsync(cancellationToken);

        foreach (var notif in trayecto.Notificaciones)
        {
            notif.Idtrayecto = null;
            if (notif.Estado == "pendiente") notif.Estado = "info";
            notif.ModoInteraccion = "simple";
        }

        db.SolicitudesTrayectos.RemoveRange(trayecto.SolicitudesTrayectos);
        db.Trayectos.Remove(trayecto);

        foreach (var idPasajero in pasajerosAfectados)
        {
            CampusDataMapper.AddNotificacion(
                db,
                idDestino: idPasajero,
                idEmisor: user.IdCursosUsuarios,
                modoInteraccion: "simple",
                tipo: "ride_update",
                titulo: $"Trayecto cancelado: {resumenTrayecto}",
                mensaje: $"{user.Nombre} ha cancelado el trayecto {resumenTrayecto}.",
                estado: "info");
        }

        CampusDataMapper.AddActividad(
            db,
            user.IdCursosUsuarios,
            categoria: "ride",
            titulo: $"Has cancelado el trayecto: {resumenTrayecto}",
            detalle: "El trayecto y sus solicitudes han sido eliminados.",
            etiquetaEstado: "Cancelado",
            tono: "danger");

        await db.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);

        return NoContent();
    }

    public override async Task<ActionResult<SolicitudTrayectoDto>> Trayectos_CreateSolicitud(
        int idTrayecto,
        CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null)
        {
            return ProblemResults.Unauthorized();
        }

        if (await ParticipationWindow.RideEnded(db, idTrayecto, cancellationToken))
            return ProblemResults.Conflict("El trayecto ha finalizado.");


        if (user.IdCursosUsuarios <= 0)
        {
            return ProblemResults.BadRequest("El usuario no posee una matrícula activa.");
        }

        var trayecto = await db.Trayectos
            .Include(t => t.SolicitudesTrayectos)
            .FirstOrDefaultAsync(t => t.Idtrayecto == idTrayecto, cancellationToken);

        if (trayecto is null)
        {
            return ProblemResults.NotFound("No existe el trayecto solicitado.");
        }

        if (trayecto.Idconductor == user.IdCursosUsuarios)
        {
            return ProblemResults.BadRequest("El conductor no puede solicitar una plaza en su propio trayecto.");
        }

        var acceptedCount = trayecto.SolicitudesTrayectos.Count(s => s.Estado == "aceptada");
        if (acceptedCount >= trayecto.PlazasTotales)
        {
            return ProblemResults.Conflict("El trayecto no tiene plazas libres disponibles.");
        }

        var duplicada = trayecto.SolicitudesTrayectos.Any(s => s.Idpasajero == user.IdCursosUsuarios);
        if (duplicada)
        {
            return ProblemResults.Conflict("Ya has enviado una solicitud para este trayecto.");
        }

        var solicitud = new SolicitudesTrayecto
        {
            Idtrayecto = idTrayecto,
            Idpasajero = user.IdCursosUsuarios,
            Estado = "pendiente",
            FechaSolicitud = DateTime.UtcNow
        };

        db.SolicitudesTrayectos.Add(solicitud);

        CampusDataMapper.AddNotificacion(
            db,
            idDestino: trayecto.Idconductor,
            idEmisor: user.IdCursosUsuarios,
            modoInteraccion: "interactiva",
            tipo: "ride_request",
            titulo: $"Nueva solicitud de plaza: {trayecto.Origen} -> {trayecto.Destino}",
            mensaje: $"{user.Nombre} ha solicitado una plaza en tu trayecto {trayecto.Origen} -> {trayecto.Destino}.",
            estado: "pendiente",
            idEvento: trayecto.Idevento,
            idTrayecto: trayecto.Idtrayecto);

        CampusDataMapper.AddActividad(
            db,
            user.IdCursosUsuarios,
            categoria: "ride",
            titulo: $"Has solicitado plaza en: {trayecto.Origen} -> {trayecto.Destino}",
            detalle: $"{trayecto.FechaHora:dd/MM/yyyy HH:mm}",
            etiquetaEstado: "Pendiente",
            tono: "info");

        await db.SaveChangesAsync(cancellationToken);

        var loaded = await db.SolicitudesTrayectos
            .AsNoTracking()
            .Include(s => s.IdpasajeroNavigation)
                .ThenInclude(cu => cu.IdusuarioNavigation)
            .Include(s => s.IdpasajeroNavigation)
                .ThenInclude(cu => cu.PerfilesCampus)
            .FirstAsync(s => s.Idsolicitud == solicitud.Idsolicitud, cancellationToken);

        return StatusCode(StatusCodes.Status201Created, CampusDataMapper.ToSolicitudTrayectoDto(loaded));
    }

    public override async Task<IActionResult> Trayectos_CancelMySolicitud(
        int idTrayecto,
        CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null)
        {
            return ProblemResults.Unauthorized();
        }

        if (await ParticipationWindow.RideEnded(db, idTrayecto, cancellationToken))
            return ProblemResults.Conflict("El trayecto ha finalizado.");


        var trayecto = await db.Trayectos
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.Idtrayecto == idTrayecto, cancellationToken);

        if (trayecto is null)
        {
            return ProblemResults.NotFound("No existe el trayecto solicitado.");
        }

        var solicitud = await db.SolicitudesTrayectos.FirstOrDefaultAsync(
            s => s.Idtrayecto == idTrayecto && s.Idpasajero == user.IdCursosUsuarios,
            cancellationToken);

        if (solicitud is null)
        {
            return ProblemResults.NotFound("No tienes ninguna solicitud en este trayecto.");
        }

        db.SolicitudesTrayectos.Remove(solicitud);

        // Marcar como info la notificación pendiente del conductor
        var driverNotifs = await db.Notificaciones
            .Where(n =>
                n.Idtrayecto == idTrayecto &&
                n.IdcursosusuariosDestino == trayecto.Idconductor &&
                n.IdcursosusuariosEmisor == user.IdCursosUsuarios &&
                n.Tipo == "ride_request" && n.Estado == "pendiente")
            .ToListAsync(cancellationToken);

        foreach (var n in driverNotifs)
        {
            n.Estado = "info";
            n.ModoInteraccion = "simple";
        }

        CampusDataMapper.AddActividad(
            db,
            user.IdCursosUsuarios,
            categoria: "ride",
            titulo: $"Has retirado tu solicitud del trayecto: {trayecto.Origen} -> {trayecto.Destino}",
            detalle: $"{trayecto.FechaHora:dd/MM/yyyy HH:mm}",
            etiquetaEstado: "Retirada",
            tono: "warning");

        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    public override async Task<ActionResult<SolicitudTrayectoDto>> Trayectos_RespondSolicitud(
        int idTrayecto,
        int idSolicitud,
        RespondSolicitudTrayectoRequestDto body,
        CancellationToken cancellationToken = default)
    {
        var user = await authService.ResolveCurrentUserAsync(Request, cancellationToken);
        if (user is null)
        {
            return ProblemResults.Unauthorized();
        }

        if (await ParticipationWindow.RideEnded(db, idTrayecto, cancellationToken))
            return ProblemResults.Conflict("El trayecto ha finalizado.");


        var trayecto = await db.Trayectos
            .Include(t => t.SolicitudesTrayectos)
            .FirstOrDefaultAsync(t => t.Idtrayecto == idTrayecto, cancellationToken);

        if (trayecto is null)
        {
            return ProblemResults.NotFound("No existe el trayecto solicitado.");
        }

        if (trayecto.Idconductor != user.IdCursosUsuarios && !user.CanModerate())
        {
            return ProblemResults.Forbidden("Solo el conductor del trayecto puede aceptar o rechazar solicitudes.");
        }

        var solicitud = trayecto.SolicitudesTrayectos
            .FirstOrDefault(s => s.Idsolicitud == idSolicitud);

        if (solicitud is null)
        {
            return ProblemResults.NotFound("No existe la solicitud indicada en este trayecto.");
        }

        if (body.IdNotificacion is int noticeId)
        {
            var current = await db.Notificaciones
                .Where(n => n.Idtrayecto == idTrayecto && n.Tipo == "ride_request" &&
                    n.IdcursosusuariosDestino == trayecto.Idconductor &&
                    n.IdcursosusuariosEmisor == solicitud.Idpasajero &&
                    n.Estado == "pendiente" && n.ModoInteraccion == "interactiva")
                .MaxAsync(n => (int?)n.Idnotificacion, cancellationToken);
            if (current != noticeId || solicitud.Estado != "pendiente")
                return ProblemResults.Conflict("Esta solicitud ya no está vigente.");
        }

        var accept = body.Estado == SolicitudDecision.Aceptada;
        if (accept)
        {
            var acceptedCount = trayecto.SolicitudesTrayectos.Count(
                s => s.Idsolicitud != idSolicitud && s.Estado == "aceptada");

            if (acceptedCount >= trayecto.PlazasTotales)
            {
                return ProblemResults.Conflict("No quedan plazas libres suficientes para aceptar esta solicitud.");
            }
        }

        var nuevoEstado = accept ? "aceptada" : "rechazada";
        solicitud.Estado = nuevoEstado;
        solicitud.FechaRespuesta = DateTime.UtcNow;

        // Actualizar notificación ride_request del conductor
        var driverNotifs = await db.Notificaciones
            .Where(n =>
                n.Idtrayecto == idTrayecto &&
                n.IdcursosusuariosDestino == trayecto.Idconductor &&
                n.IdcursosusuariosEmisor == solicitud.Idpasajero &&
                n.Tipo == "ride_request" && n.Estado == "pendiente")
            .ToListAsync(cancellationToken);

        foreach (var n in driverNotifs)
        {
            n.Estado = nuevoEstado;
            n.Leida = true;
            n.ModoInteraccion = "simple";
        }

        // Enviar ride_update simple al pasajero
        CampusDataMapper.AddNotificacion(
            db,
            idDestino: solicitud.Idpasajero,
            idEmisor: user.IdCursosUsuarios,
            modoInteraccion: "simple",
            tipo: "ride_update",
            titulo: $"Solicitud {(accept ? "aceptada" : "rechazada")}: {trayecto.Origen} -> {trayecto.Destino}",
            mensaje: $"{user.Nombre} ha {(accept ? "aceptado" : "rechazado")} tu solicitud para el trayecto {trayecto.Origen} -> {trayecto.Destino}.",
            estado: nuevoEstado,
            idEvento: trayecto.Idevento,
            idTrayecto: trayecto.Idtrayecto);

        CampusDataMapper.AddActividad(
            db,
            user.IdCursosUsuarios,
            categoria: "ride",
            titulo: $"Has {(accept ? "aceptado" : "rechazado")} una solicitud en {trayecto.Origen} -> {trayecto.Destino}",
            detalle: $"Solicitud #{solicitud.Idsolicitud}",
            etiquetaEstado: accept ? "Aceptada" : "Rechazada",
            tono: accept ? "success" : "warning");

        await db.SaveChangesAsync(cancellationToken);

        var loaded = await db.SolicitudesTrayectos
            .AsNoTracking()
            .Include(s => s.IdpasajeroNavigation)
                .ThenInclude(cu => cu.IdusuarioNavigation)
            .Include(s => s.IdpasajeroNavigation)
                .ThenInclude(cu => cu.PerfilesCampus)
            .FirstAsync(s => s.Idsolicitud == idSolicitud, cancellationToken);

        return Ok(CampusDataMapper.ToSolicitudTrayectoDto(loaded));
    }
}
