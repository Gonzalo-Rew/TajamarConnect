using System;
using System.Collections.Generic;

namespace TajamarConnect.Api.Data.Entities;

public partial class HistorialActividad
{
    public int Idactividad { get; set; }

    public int Idcursosusuarios { get; set; }

    public string Categoria { get; set; } = null!;

    public string Titulo { get; set; } = null!;

    public string Detalle { get; set; } = null!;

    public string EtiquetaEstado { get; set; } = null!;

    public string Tono { get; set; } = null!;

    public DateTime FechaRegistro { get; set; }

    public virtual Cursosusuariostajamar IdcursosusuariosNavigation { get; set; } = null!;
}
