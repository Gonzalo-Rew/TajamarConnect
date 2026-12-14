using System;
using System.Collections.Generic;

namespace TajamarConnect.Api.Data.Entities;

public partial class Rolescharlastajamar
{
    public int Idrole { get; set; }

    public string? Role { get; set; }

    public virtual ICollection<Usuariostajamar> Usuariostajamars { get; set; } = new List<Usuariostajamar>();
}
