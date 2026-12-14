using System;
using System.Collections.Generic;

namespace TajamarConnect.Api.Data.Entities;

public partial class SolicitudesTrayecto
{
    public int Idsolicitud { get; set; }

    public int Idtrayecto { get; set; }

    public int Idpasajero { get; set; }

    public string Estado { get; set; } = null!;

    public DateTime FechaSolicitud { get; set; }

    public DateTime? FechaRespuesta { get; set; }

    public virtual Cursosusuariostajamar IdpasajeroNavigation { get; set; } = null!;

    public virtual Trayecto IdtrayectoNavigation { get; set; } = null!;
}
