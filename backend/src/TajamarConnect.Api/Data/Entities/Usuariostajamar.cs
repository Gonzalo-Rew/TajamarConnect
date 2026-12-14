using System;
using System.Collections.Generic;

namespace TajamarConnect.Api.Data.Entities;

public partial class Usuariostajamar
{
    public int Idusuario { get; set; }

    public string? Nombre { get; set; }

    public string? Apellidos { get; set; }

    public string? Email { get; set; }

    public bool? Estado { get; set; }

    public string? Imagen { get; set; }

    public string? Password { get; set; }

    public int? Idrole { get; set; }

    public virtual ICollection<Cursosusuariostajamar> Cursosusuariostajamars { get; set; } = new List<Cursosusuariostajamar>();

    public virtual Rolescharlastajamar? IdroleNavigation { get; set; }
}
