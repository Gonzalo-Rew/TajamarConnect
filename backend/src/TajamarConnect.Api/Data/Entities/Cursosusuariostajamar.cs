using System;
using System.Collections.Generic;

namespace TajamarConnect.Api.Data.Entities;

public partial class Cursosusuariostajamar
{
    public int Idcursosusuarios { get; set; }

    public int? Idcurso { get; set; }

    public int? Idusuario { get; set; }

    public virtual ICollection<EquiposHackathon> EquiposHackathons { get; set; } = new List<EquiposHackathon>();

    public virtual ICollection<EventoAsistente> EventoAsistentes { get; set; } = new List<EventoAsistente>();

    public virtual ICollection<Evento> Eventos { get; set; } = new List<Evento>();

    public virtual ICollection<HistorialActividad> HistorialActividads { get; set; } = new List<HistorialActividad>();

    public virtual Cursostajamar? IdcursoNavigation { get; set; }

    public virtual Usuariostajamar? IdusuarioNavigation { get; set; }

    public virtual ICollection<MiembrosEquipoHackathon> MiembrosEquipoHackathons { get; set; } = new List<MiembrosEquipoHackathon>();

    public virtual ICollection<Notificacione> NotificacioneIdcursosusuariosDestinoNavigations { get; set; } = new List<Notificacione>();

    public virtual ICollection<Notificacione> NotificacioneIdcursosusuariosEmisorNavigations { get; set; } = new List<Notificacione>();

    public virtual PerfilesCampus? PerfilesCampus { get; set; }

    public virtual ICollection<SolicitudesTrayecto> SolicitudesTrayectos { get; set; } = new List<SolicitudesTrayecto>();

    public virtual ICollection<Trayecto> Trayectos { get; set; } = new List<Trayecto>();
}
