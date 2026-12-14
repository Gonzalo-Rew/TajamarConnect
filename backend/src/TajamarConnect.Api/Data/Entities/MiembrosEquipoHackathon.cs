using System;
using System.Collections.Generic;

namespace TajamarConnect.Api.Data.Entities;

public partial class MiembrosEquipoHackathon
{
    public int Idmiembroequipo { get; set; }

    public int Idequipo { get; set; }

    public int Idevento { get; set; }

    public int Idcursosusuarios { get; set; }

    public string Estado { get; set; } = null!;

    public DateTime FechaCreacion { get; set; }

    public virtual Cursosusuariostajamar IdcursosusuariosNavigation { get; set; } = null!;

    public virtual EquiposHackathon IdequipoNavigation { get; set; } = null!;

    public virtual Evento IdeventoNavigation { get; set; } = null!;
}
