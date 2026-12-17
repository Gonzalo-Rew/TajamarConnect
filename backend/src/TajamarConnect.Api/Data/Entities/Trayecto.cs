using System;
using System.Collections.Generic;

namespace TajamarConnect.Api.Data.Entities;

public partial class Trayecto
{
    public Guid? IdSerie { get; set; }
    public decimal? OrigenLatitud { get; set; }
    public decimal? OrigenLongitud { get; set; }
    public decimal? DestinoLatitud { get; set; }
    public decimal? DestinoLongitud { get; set; }
    public int Idtrayecto { get; set; }

    public int Idconductor { get; set; }

    public int? Idevento { get; set; }

    public string Origen { get; set; } = null!;

    public string Destino { get; set; } = null!;

    public DateTime FechaHora { get; set; }

    public bool TieneVuelta { get; set; }

    public DateTime? FechaHoraVuelta { get; set; }

    public int PlazasTotales { get; set; }

    public bool DividirGastos { get; set; }

    public string ObservacionesConductor { get; set; } = null!;

    public DateTime FechaCreacion { get; set; }

    public virtual Cursosusuariostajamar IdconductorNavigation { get; set; } = null!;

    public virtual Evento? IdeventoNavigation { get; set; }

    public virtual ICollection<Notificacione> Notificaciones { get; set; } = new List<Notificacione>();

    public virtual ICollection<SolicitudesTrayecto> SolicitudesTrayectos { get; set; } = new List<SolicitudesTrayecto>();
}
