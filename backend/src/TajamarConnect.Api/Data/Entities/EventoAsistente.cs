using System;
using System.Collections.Generic;

namespace TajamarConnect.Api.Data.Entities;

public partial class EventoAsistente
{
    public int Idasistencia { get; set; }

    public int Idevento { get; set; }

    public int Idcursosusuarios { get; set; }

    public DateTime FechaInscripcion { get; set; }

    public virtual Cursosusuariostajamar IdcursosusuariosNavigation { get; set; } = null!;

    public virtual Evento IdeventoNavigation { get; set; } = null!;
}
