using System;
using System.Collections.Generic;

namespace TajamarConnect.Api.Data.Entities;

public partial class Categorium
{
    public int Idcategoria { get; set; }

    public string Nombre { get; set; } = null!;

    public string ColorClave { get; set; } = null!;

    public bool Activa { get; set; }

    public virtual ICollection<EventoCategorium> EventoCategoria { get; set; } = new List<EventoCategorium>();
}
