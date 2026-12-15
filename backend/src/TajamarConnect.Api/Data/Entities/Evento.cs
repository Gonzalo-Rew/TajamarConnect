using System;
using System.Collections.Generic;

namespace TajamarConnect.Api.Data.Entities;

public partial class Evento
{
    public int Idevento { get; set; }

    public string Titulo { get; set; } = null!;

    public string Descripcion { get; set; } = null!;

    public string Tipo { get; set; } = null!;

    public DateTime FechaHora { get; set; }

    public DateTime? FechaHoraFin { get; set; }

    public string Ubicacion { get; set; } = null!;

    public int? MaxPorGrupo { get; set; }

    public int Idorganizador { get; set; }

    public DateTime FechaCreacion { get; set; }

    public virtual ICollection<EquiposHackathon> EquiposHackathons { get; set; } = new List<EquiposHackathon>();

    public virtual ICollection<EventoAsistente> EventoAsistentes { get; set; } = new List<EventoAsistente>();

    public virtual ICollection<EventoCategorium> EventoCategoria { get; set; } = new List<EventoCategorium>();

    public virtual Cursosusuariostajamar IdorganizadorNavigation { get; set; } = null!;

    public virtual ICollection<MiembrosEquipoHackathon> MiembrosEquipoHackathons { get; set; } = new List<MiembrosEquipoHackathon>();

    public virtual ICollection<Notificacione> Notificaciones { get; set; } = new List<Notificacione>();

    public virtual ICollection<Trayecto> Trayectos { get; set; } = new List<Trayecto>();
}
