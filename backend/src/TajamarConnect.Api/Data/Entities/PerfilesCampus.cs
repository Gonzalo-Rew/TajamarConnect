using System;
using System.Collections.Generic;

namespace TajamarConnect.Api.Data.Entities;

public partial class PerfilesCampus
{
    public int Idperfil { get; set; }

    public int Idcursosusuarios { get; set; }

    public string? Observaciones { get; set; }

    public string? Vehiculo { get; set; }

    public DateTime FechaActualizacion { get; set; }

    public virtual Cursosusuariostajamar IdcursosusuariosNavigation { get; set; } = null!;
}
