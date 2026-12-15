using System;
using System.Collections.Generic;

namespace TajamarConnect.Api.Data.Entities;

public partial class Notificacione
{
    public int Idnotificacion { get; set; }

    public int IdcursosusuariosDestino { get; set; }

    public int? IdcursosusuariosEmisor { get; set; }

    public string ModoInteraccion { get; set; } = null!;

    public string Tipo { get; set; } = null!;

    public int? Idevento { get; set; }

    public int? Idequipo { get; set; }

    public int? Idtrayecto { get; set; }

    public string Titulo { get; set; } = null!;

    public string Mensaje { get; set; } = null!;

    public string Estado { get; set; } = null!;

    public bool Leida { get; set; }

    public DateTime FechaCreacion { get; set; }

    public virtual Cursosusuariostajamar IdcursosusuariosDestinoNavigation { get; set; } = null!;

    public virtual Cursosusuariostajamar? IdcursosusuariosEmisorNavigation { get; set; }

    public virtual EquiposHackathon? IdequipoNavigation { get; set; }

    public virtual Evento? IdeventoNavigation { get; set; }

    public virtual Trayecto? IdtrayectoNavigation { get; set; }
}
