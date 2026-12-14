using System;
using System.Collections.Generic;

namespace TajamarConnect.Api.Data.Entities;

public partial class EquiposHackathon
{
    public int Idequipo { get; set; }

    public int Idevento { get; set; }

    public string Nombre { get; set; } = null!;

    public string IdeaProyecto { get; set; } = null!;

    public int MaxMiembros { get; set; }

    public int Idowner { get; set; }

    public DateTime FechaCreacion { get; set; }

    public virtual Evento IdeventoNavigation { get; set; } = null!;

    public virtual Cursosusuariostajamar IdownerNavigation { get; set; } = null!;

    public virtual ICollection<MiembrosEquipoHackathon> MiembrosEquipoHackathons { get; set; } = new List<MiembrosEquipoHackathon>();

    public virtual ICollection<Notificacione> Notificaciones { get; set; } = new List<Notificacione>();
}
