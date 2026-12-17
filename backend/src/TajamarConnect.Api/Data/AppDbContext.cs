using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore;
using TajamarConnect.Api.Data.Entities;

namespace TajamarConnect.Api.Data;

public partial class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options)
        : base(options)
    {
    }

    public virtual DbSet<Categorium> Categoria { get; set; }

    public virtual DbSet<Cursostajamar> Cursostajamars { get; set; }

    public virtual DbSet<Cursosusuariostajamar> Cursosusuariostajamars { get; set; }

    public virtual DbSet<EquiposHackathon> EquiposHackathons { get; set; }

    public virtual DbSet<Evento> Eventos { get; set; }

    public virtual DbSet<EventoAsistente> EventoAsistentes { get; set; }

    public virtual DbSet<EventoCategorium> EventoCategoria { get; set; }

    public virtual DbSet<HistorialActividad> HistorialActividads { get; set; }

    public virtual DbSet<MiembrosEquipoHackathon> MiembrosEquipoHackathons { get; set; }

    public virtual DbSet<Notificacione> Notificaciones { get; set; }

    public virtual DbSet<PerfilesCampus> PerfilesCampuses { get; set; }

    public virtual DbSet<Rolescharlastajamar> Rolescharlastajamars { get; set; }

    public virtual DbSet<SolicitudesTrayecto> SolicitudesTrayectos { get; set; }

    public virtual DbSet<Trayecto> Trayectos { get; set; }

    public virtual DbSet<Usuariostajamar> Usuariostajamars { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Categorium>(entity =>
        {
            entity.HasKey(e => e.Idcategoria).HasName("categoria_idcategoria_primary");

            entity.ToTable("CATEGORIA");

            entity.HasIndex(e => e.Nombre, "categoria_nombre_unique").IsUnique();

            entity.Property(e => e.Idcategoria).HasColumnName("IDCATEGORIA");
            entity.Property(e => e.Activa)
                .HasDefaultValue(true)
                .HasColumnName("ACTIVA");
            entity.Property(e => e.ColorClave)
                .HasMaxLength(30)
                .HasColumnName("COLOR_CLAVE");
            entity.Property(e => e.Nombre)
                .HasMaxLength(60)
                .HasColumnName("NOMBRE");
        });

        modelBuilder.Entity<Cursostajamar>(entity =>
        {
            entity.HasKey(e => e.Idcurso);

            entity.ToTable("CURSOSTAJAMAR");

            entity.Property(e => e.Idcurso)
                .ValueGeneratedNever()
                .HasColumnName("IDCURSO");
            entity.Property(e => e.Activo).HasColumnName("ACTIVO");
            entity.Property(e => e.Fechafin)
                .HasColumnType("datetime")
                .HasColumnName("FECHAFIN");
            entity.Property(e => e.Fechainicio)
                .HasColumnType("datetime")
                .HasColumnName("FECHAINICIO");
            entity.Property(e => e.Nombre)
                .HasMaxLength(150)
                .HasColumnName("NOMBRE");
        });

        modelBuilder.Entity<Cursosusuariostajamar>(entity =>
        {
            entity.HasKey(e => e.Idcursosusuarios);

            entity.ToTable("CURSOSUSUARIOSTAJAMAR");

            entity.HasIndex(e => new { e.Idcurso, e.Idusuario }, "u_idcurso_idusuario").IsUnique();

            entity.Property(e => e.Idcursosusuarios)
                .ValueGeneratedNever()
                .HasColumnName("IDCURSOSUSUARIOS");
            entity.Property(e => e.Idcurso).HasColumnName("IDCURSO");
            entity.Property(e => e.Idusuario).HasColumnName("IDUSUARIO");

            entity.HasOne(d => d.IdcursoNavigation).WithMany(p => p.Cursosusuariostajamars)
                .HasForeignKey(d => d.Idcurso)
                .HasConstraintName("FK_CURSOSUSUARIOSTAJAMAR_CURSOSTAJAMAR");

            entity.HasOne(d => d.IdusuarioNavigation).WithMany(p => p.Cursosusuariostajamars)
                .HasForeignKey(d => d.Idusuario)
                .HasConstraintName("FK_CURSOSUSUARIOSTAJAMAR_USUARIOSTAJAMAR");
        });

        modelBuilder.Entity<EquiposHackathon>(entity =>
        {
            entity.HasKey(e => e.Idequipo).HasName("equipos_hackathon_idequipo_primary");

            entity.ToTable("EQUIPOS_HACKATHON");

            entity.Property(e => e.Idequipo).HasColumnName("IDEQUIPO");
            entity.Property(e => e.FechaCreacion)
                .HasDefaultValueSql("(getdate())")
                .HasColumnType("datetime")
                .HasColumnName("FECHA_CREACION");
            entity.Property(e => e.IdeaProyecto)
                .HasMaxLength(500)
                .HasColumnName("IDEA_PROYECTO");
            entity.Property(e => e.Idevento).HasColumnName("IDEVENTO");
            entity.Property(e => e.Idowner).HasColumnName("IDOWNER");
            entity.Property(e => e.MaxMiembros).HasColumnName("MAX_MIEMBROS");
            entity.Property(e => e.Nombre)
                .HasMaxLength(100)
                .HasColumnName("NOMBRE");

            entity.HasOne(d => d.IdeventoNavigation).WithMany(p => p.EquiposHackathons)
                .HasForeignKey(d => d.Idevento)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("equipos_hackathon_idevento_foreign");

            entity.HasOne(d => d.IdownerNavigation).WithMany(p => p.EquiposHackathons)
                .HasForeignKey(d => d.Idowner)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("equipos_hackathon_idowner_foreign");
        });

        modelBuilder.Entity<Evento>(entity =>
        {
            entity.HasKey(e => e.Idevento).HasName("eventos_idevento_primary");

            entity.ToTable("EVENTOS");

            entity.Property(e => e.Idevento).HasColumnName("IDEVENTO");
            entity.Property(e => e.Descripcion)
                .HasMaxLength(1000)
                .HasColumnName("DESCRIPCION");
            entity.Property(e => e.FechaCreacion)
                .HasDefaultValueSql("(getdate())")
                .HasColumnType("datetime")
                .HasColumnName("FECHA_CREACION");
            entity.Property(e => e.FechaHora)
                .HasColumnType("datetime")
                .HasColumnName("FECHA_HORA");
            entity.Property(e => e.FechaHoraFin)
                .HasColumnType("datetime")
                .HasColumnName("FECHA_HORA_FIN");
            entity.Property(e => e.Idorganizador).HasColumnName("IDORGANIZADOR");
            entity.Property(e => e.MaxPorGrupo).HasColumnName("MAX_POR_GRUPO");
            entity.Property(e => e.Tipo)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("TIPO");
            entity.Property(e => e.Titulo)
                .HasMaxLength(150)
                .HasColumnName("TITULO");
            entity.Property(e => e.Ubicacion)
                .HasMaxLength(150)
                .HasColumnName("UBICACION");

            entity.HasOne(d => d.IdorganizadorNavigation).WithMany(p => p.Eventos)
                .HasForeignKey(d => d.Idorganizador)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("eventos_idorganizador_foreign");
        });

        modelBuilder.Entity<EventoAsistente>(entity =>
        {
            entity.HasKey(e => e.Idasistencia).HasName("evento_asistentes_idasistencia_primary");

            entity.ToTable("EVENTO_ASISTENTES");

            entity.HasIndex(e => new { e.Idevento, e.Idcursosusuarios }, "evento_asistentes_idevento_idcursosusuarios_unique").IsUnique();

            entity.Property(e => e.Idasistencia).HasColumnName("IDASISTENCIA");
            entity.Property(e => e.FechaInscripcion)
                .HasDefaultValueSql("(getdate())")
                .HasColumnType("datetime")
                .HasColumnName("FECHA_INSCRIPCION");
            entity.Property(e => e.Idcursosusuarios).HasColumnName("IDCURSOSUSUARIOS");
            entity.Property(e => e.Idevento).HasColumnName("IDEVENTO");

            entity.HasOne(d => d.IdcursosusuariosNavigation).WithMany(p => p.EventoAsistentes)
                .HasForeignKey(d => d.Idcursosusuarios)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("evento_asistentes_idcursosusuarios_foreign");

            entity.HasOne(d => d.IdeventoNavigation).WithMany(p => p.EventoAsistentes)
                .HasForeignKey(d => d.Idevento)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("evento_asistentes_idevento_foreign");
        });

        modelBuilder.Entity<EventoCategorium>(entity =>
        {
            entity.HasKey(e => e.Ideventocategoria).HasName("evento_categoria_ideventocategoria_primary");

            entity.ToTable("EVENTO_CATEGORIA");

            entity.HasIndex(e => new { e.Idevento, e.Idcategoria }, "evento_categoria_idevento_idcategoria_unique").IsUnique();

            entity.Property(e => e.Ideventocategoria).HasColumnName("IDEVENTOCATEGORIA");
            entity.Property(e => e.Idcategoria).HasColumnName("IDCATEGORIA");
            entity.Property(e => e.Idevento).HasColumnName("IDEVENTO");

            entity.HasOne(d => d.IdcategoriaNavigation).WithMany(p => p.EventoCategoria)
                .HasForeignKey(d => d.Idcategoria)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("evento_categoria_idcategoria_foreign");

            entity.HasOne(d => d.IdeventoNavigation).WithMany(p => p.EventoCategoria)
                .HasForeignKey(d => d.Idevento)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("evento_categoria_idevento_foreign");
        });

        modelBuilder.Entity<HistorialActividad>(entity =>
        {
            entity.HasKey(e => e.Idactividad).HasName("historial_actividad_idactividad_primary");

            entity.ToTable("HISTORIAL_ACTIVIDAD");

            entity.Property(e => e.Idactividad).HasColumnName("IDACTIVIDAD");
            entity.Property(e => e.Categoria)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("CATEGORIA");
            entity.Property(e => e.Detalle)
                .HasMaxLength(350)
                .HasColumnName("DETALLE");
            entity.Property(e => e.EtiquetaEstado)
                .HasMaxLength(50)
                .HasColumnName("ETIQUETA_ESTADO");
            entity.Property(e => e.FechaRegistro)
                .HasDefaultValueSql("(getdate())")
                .HasColumnType("datetime")
                .HasColumnName("FECHA_REGISTRO");
            entity.Property(e => e.Idcursosusuarios).HasColumnName("IDCURSOSUSUARIOS");
            entity.Property(e => e.Titulo)
                .HasMaxLength(180)
                .HasColumnName("TITULO");
            entity.Property(e => e.Tono)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("TONO");

            entity.HasOne(d => d.IdcursosusuariosNavigation).WithMany(p => p.HistorialActividads)
                .HasForeignKey(d => d.Idcursosusuarios)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("historial_actividad_idcursosusuarios_foreign");
        });

        modelBuilder.Entity<MiembrosEquipoHackathon>(entity =>
        {
            entity.HasKey(e => e.Idmiembroequipo).HasName("miembros_equipo_hackathon_idmiembroequipo_primary");

            entity.ToTable("MIEMBROS_EQUIPO_HACKATHON");

            entity.HasIndex(e => new { e.Idevento, e.Idcursosusuarios }, "miembros_equipo_hackathon_confirmado_evento_unique")
                .IsUnique()
                .HasFilter("([ESTADO]='confirmado')");

            entity.HasIndex(e => new { e.Idequipo, e.Idcursosusuarios }, "miembros_equipo_hackathon_idequipo_idcursosusuarios_unique").IsUnique();

            entity.Property(e => e.Idmiembroequipo).HasColumnName("IDMIEMBROEQUIPO");
            entity.Property(e => e.Estado)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("ESTADO");
            entity.Property(e => e.FechaCreacion)
                .HasDefaultValueSql("(getdate())")
                .HasColumnType("datetime")
                .HasColumnName("FECHA_CREACION");
            entity.Property(e => e.Idcursosusuarios).HasColumnName("IDCURSOSUSUARIOS");
            entity.Property(e => e.Idequipo).HasColumnName("IDEQUIPO");
            entity.Property(e => e.Idevento).HasColumnName("IDEVENTO");

            entity.HasOne(d => d.IdcursosusuariosNavigation).WithMany(p => p.MiembrosEquipoHackathons)
                .HasForeignKey(d => d.Idcursosusuarios)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("miembros_equipo_hackathon_idcursosusuarios_foreign");

            entity.HasOne(d => d.IdequipoNavigation).WithMany(p => p.MiembrosEquipoHackathons)
                .HasForeignKey(d => d.Idequipo)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("miembros_equipo_hackathon_idequipo_foreign");

            entity.HasOne(d => d.IdeventoNavigation).WithMany(p => p.MiembrosEquipoHackathons)
                .HasForeignKey(d => d.Idevento)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("miembros_equipo_hackathon_idevento_foreign");
        });

        modelBuilder.Entity<Notificacione>(entity =>
        {
            entity.HasKey(e => e.Idnotificacion).HasName("notificaciones_idnotificacion_primary");

            entity.ToTable("NOTIFICACIONES");

            entity.Property(e => e.Idnotificacion).HasColumnName("IDNOTIFICACION");
            entity.Property(e => e.Estado)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("ESTADO");
            entity.Property(e => e.FechaCreacion)
                .HasDefaultValueSql("(getdate())")
                .HasColumnType("datetime")
                .HasColumnName("FECHA_CREACION");
            entity.Property(e => e.IdcursosusuariosDestino).HasColumnName("IDCURSOSUSUARIOS_DESTINO");
            entity.Property(e => e.IdcursosusuariosEmisor).HasColumnName("IDCURSOSUSUARIOS_EMISOR");
            entity.Property(e => e.Idequipo).HasColumnName("IDEQUIPO");
            entity.Property(e => e.Idevento).HasColumnName("IDEVENTO");
            entity.Property(e => e.Idtrayecto).HasColumnName("IDTRAYECTO");
            entity.Property(e => e.Leida).HasColumnName("LEIDA");
            entity.Property(e => e.Mensaje)
                .HasMaxLength(500)
                .HasColumnName("MENSAJE");
            entity.Property(e => e.ModoInteraccion)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("MODO_INTERACCION");
            entity.Property(e => e.Tipo)
                .HasMaxLength(30)
                .IsUnicode(false)
                .HasColumnName("TIPO");
            entity.Property(e => e.Titulo)
                .HasMaxLength(150)
                .HasColumnName("TITULO");

            entity.HasOne(d => d.IdcursosusuariosDestinoNavigation).WithMany(p => p.NotificacioneIdcursosusuariosDestinoNavigations)
                .HasForeignKey(d => d.IdcursosusuariosDestino)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("notificaciones_idcursosusuarios_destino_foreign");

            entity.HasOne(d => d.IdcursosusuariosEmisorNavigation).WithMany(p => p.NotificacioneIdcursosusuariosEmisorNavigations)
                .HasForeignKey(d => d.IdcursosusuariosEmisor)
                .HasConstraintName("notificaciones_idcursosusuarios_emisor_foreign");

            entity.HasOne(d => d.IdequipoNavigation).WithMany(p => p.Notificaciones)
                .HasForeignKey(d => d.Idequipo)
                .HasConstraintName("notificaciones_idequipo_foreign");

            entity.HasOne(d => d.IdeventoNavigation).WithMany(p => p.Notificaciones)
                .HasForeignKey(d => d.Idevento)
                .HasConstraintName("notificaciones_idevento_foreign");

            entity.HasOne(d => d.IdtrayectoNavigation).WithMany(p => p.Notificaciones)
                .HasForeignKey(d => d.Idtrayecto)
                .HasConstraintName("notificaciones_idtrayecto_foreign");
        });

        modelBuilder.Entity<PerfilesCampus>(entity =>
        {
            entity.HasKey(e => e.Idperfil).HasName("perfiles_campus_idperfil_primary");

            entity.ToTable("PERFILES_CAMPUS");

            entity.HasIndex(e => e.Idcursosusuarios, "perfiles_campus_idcursosusuarios_unique").IsUnique();

            entity.Property(e => e.Idperfil).HasColumnName("IDPERFIL");
            entity.Property(e => e.FechaActualizacion)
                .HasDefaultValueSql("(getdate())")
                .HasColumnType("datetime")
                .HasColumnName("FECHA_ACTUALIZACION");
            entity.Property(e => e.Idcursosusuarios).HasColumnName("IDCURSOSUSUARIOS");
            entity.Property(e => e.Observaciones)
                .HasMaxLength(500)
                .HasColumnName("OBSERVACIONES");
            entity.Property(e => e.Vehiculo)
                .HasMaxLength(150)
                .HasColumnName("VEHICULO");

            entity.HasOne(d => d.IdcursosusuariosNavigation).WithOne(p => p.PerfilesCampus)
                .HasForeignKey<PerfilesCampus>(d => d.Idcursosusuarios)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("perfiles_campus_idcursosusuarios_foreign");
        });

        modelBuilder.Entity<Rolescharlastajamar>(entity =>
        {
            entity.HasKey(e => e.Idrole);

            entity.ToTable("ROLESCHARLASTAJAMAR");

            entity.Property(e => e.Idrole)
                .ValueGeneratedNever()
                .HasColumnName("IDROLE");
            entity.Property(e => e.Role)
                .HasMaxLength(50)
                .HasColumnName("ROLE");
        });

        modelBuilder.Entity<SolicitudesTrayecto>(entity =>
        {
            entity.HasKey(e => e.Idsolicitud).HasName("solicitudes_trayecto_idsolicitud_primary");

            entity.ToTable("SOLICITUDES_TRAYECTO");

            entity.HasIndex(e => new { e.Idtrayecto, e.Idpasajero }, "solicitudes_trayecto_idtrayecto_idpasajero_unique").IsUnique();

            entity.Property(e => e.Idsolicitud).HasColumnName("IDSOLICITUD");
            entity.Property(e => e.Estado)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("ESTADO");
            entity.Property(e => e.FechaRespuesta)
                .HasColumnType("datetime")
                .HasColumnName("FECHA_RESPUESTA");
            entity.Property(e => e.FechaSolicitud)
                .HasDefaultValueSql("(getdate())")
                .HasColumnType("datetime")
                .HasColumnName("FECHA_SOLICITUD");
            entity.Property(e => e.Idpasajero).HasColumnName("IDPASAJERO");
            entity.Property(e => e.Idtrayecto).HasColumnName("IDTRAYECTO");

            entity.HasOne(d => d.IdpasajeroNavigation).WithMany(p => p.SolicitudesTrayectos)
                .HasForeignKey(d => d.Idpasajero)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("solicitudes_trayecto_idpasajero_foreign");

            entity.HasOne(d => d.IdtrayectoNavigation).WithMany(p => p.SolicitudesTrayectos)
                .HasForeignKey(d => d.Idtrayecto)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("solicitudes_trayecto_idtrayecto_foreign");
        });

        modelBuilder.Entity<Trayecto>(entity =>
        {
            entity.Property(e => e.IdSerie).HasColumnName("ID_SERIE");
            entity.HasIndex(e => e.IdSerie);
            entity.HasKey(e => e.Idtrayecto).HasName("trayectos_idtrayecto_primary");

            entity.ToTable("TRAYECTOS", table =>
            {
                foreach (var name in new[] { "ORIGEN", "DESTINO" })
                {
                    table.HasCheckConstraint($"CK_TRAYECTOS_{name}_COORDENADAS",
                        $"([{name}_LATITUD] IS NULL AND [{name}_LONGITUD] IS NULL) OR " +
                        $"([{name}_LATITUD] IS NOT NULL AND [{name}_LONGITUD] IS NOT NULL AND " +
                        $"[{name}_LATITUD] BETWEEN -90 AND 90 AND [{name}_LONGITUD] BETWEEN -180 AND 180)");
                }
            });
            entity.Property(e => e.OrigenLatitud).HasColumnType("decimal(9,6)").HasColumnName("ORIGEN_LATITUD");
            entity.Property(e => e.OrigenLongitud).HasColumnType("decimal(9,6)").HasColumnName("ORIGEN_LONGITUD");
            entity.Property(e => e.DestinoLatitud).HasColumnType("decimal(9,6)").HasColumnName("DESTINO_LATITUD");
            entity.Property(e => e.DestinoLongitud).HasColumnType("decimal(9,6)").HasColumnName("DESTINO_LONGITUD");

            entity.Property(e => e.Idtrayecto).HasColumnName("IDTRAYECTO");
            entity.Property(e => e.Destino)
                .HasMaxLength(150)
                .HasColumnName("DESTINO");
            entity.Property(e => e.DividirGastos)
                .HasDefaultValue(true)
                .HasColumnName("DIVIDIR_GASTOS");
            entity.Property(e => e.FechaCreacion)
                .HasDefaultValueSql("(getdate())")
                .HasColumnType("datetime")
                .HasColumnName("FECHA_CREACION");
            entity.Property(e => e.FechaHora)
                .HasColumnType("datetime")
                .HasColumnName("FECHA_HORA");
            entity.Property(e => e.FechaHoraVuelta)
                .HasColumnType("datetime")
                .HasColumnName("FECHA_HORA_VUELTA");
            entity.Property(e => e.Idconductor).HasColumnName("IDCONDUCTOR");
            entity.Property(e => e.Idevento).HasColumnName("IDEVENTO");
            entity.Property(e => e.ObservacionesConductor)
                .HasMaxLength(500)
                .HasColumnName("OBSERVACIONES_CONDUCTOR");
            entity.Property(e => e.Origen)
                .HasMaxLength(150)
                .HasColumnName("ORIGEN");
            entity.Property(e => e.PlazasTotales).HasColumnName("PLAZAS_TOTALES");
            entity.Property(e => e.TieneVuelta).HasColumnName("TIENE_VUELTA");

            entity.HasOne(d => d.IdconductorNavigation).WithMany(p => p.Trayectos)
                .HasForeignKey(d => d.Idconductor)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("trayectos_idconductor_foreign");

            entity.HasOne(d => d.IdeventoNavigation).WithMany(p => p.Trayectos)
                .HasForeignKey(d => d.Idevento)
                .HasConstraintName("trayectos_idevento_foreign");
        });

        modelBuilder.Entity<Usuariostajamar>(entity =>
        {
            entity.HasKey(e => e.Idusuario);

            entity.ToTable("USUARIOSTAJAMAR");

            entity.HasIndex(e => e.Email, "u_mailuser").IsUnique();

            entity.Property(e => e.Idusuario)
                .ValueGeneratedNever()
                .HasColumnName("IDUSUARIO");
            entity.Property(e => e.Apellidos)
                .HasMaxLength(70)
                .HasColumnName("APELLIDOS");
            entity.Property(e => e.Email)
                .HasMaxLength(70)
                .HasColumnName("EMAIL");
            entity.Property(e => e.Estado).HasColumnName("ESTADO");
            entity.Property(e => e.Idrole).HasColumnName("IDROLE");
            entity.Property(e => e.Imagen)
                .HasMaxLength(600)
                .HasColumnName("IMAGEN");
            entity.Property(e => e.Nombre)
                .HasMaxLength(70)
                .HasColumnName("NOMBRE");
            entity.Property(e => e.Password)
                .HasMaxLength(100)
                .HasColumnName("PASSWORD");

            entity.HasOne(d => d.IdroleNavigation).WithMany(p => p.Usuariostajamars)
                .HasForeignKey(d => d.Idrole)
                .HasConstraintName("FK_USUARIOSTAJAMAR_ROLESCHARLASTAJAMAR");
        });

        OnModelCreatingPartial(modelBuilder);
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);
}
