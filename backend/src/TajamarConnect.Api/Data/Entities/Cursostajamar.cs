using System;
using System.Collections.Generic;

namespace TajamarConnect.Api.Data.Entities;

public partial class Cursostajamar
{
    public int Idcurso { get; set; }

    public string? Nombre { get; set; }

    public DateTime? Fechainicio { get; set; }

    public DateTime? Fechafin { get; set; }

    public bool? Activo { get; set; }

    public virtual ICollection<Cursosusuariostajamar> Cursosusuariostajamars { get; set; } = new List<Cursosusuariostajamar>();
}
