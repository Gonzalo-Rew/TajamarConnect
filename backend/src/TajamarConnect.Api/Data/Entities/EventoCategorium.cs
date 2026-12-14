using System;
using System.Collections.Generic;

namespace TajamarConnect.Api.Data.Entities;

public partial class EventoCategorium
{
    public int Ideventocategoria { get; set; }

    public int Idevento { get; set; }

    public int Idcategoria { get; set; }

    public virtual Categorium IdcategoriaNavigation { get; set; } = null!;

    public virtual Evento IdeventoNavigation { get; set; } = null!;
}
