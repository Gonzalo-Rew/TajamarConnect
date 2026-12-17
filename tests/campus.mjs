// Solo para Playwright. Ninguna petición a la API abandona el navegador.
export async function campus(page) {
  await page.clock.setFixedTime(new Date("2030-01-03T11:00:00+01:00"));
  const users = [
    "Ana Torres",
    "Leo Vidal",
    "Inés Mora",
    "Hugo Cano",
    "Eva Marín",
    "Noa Campos",
  ].map((full, i) => ({
    idUsuario: 101 + i,
    idCursosUsuarios: i + 1,
    nombre: full.split(" ")[0],
    apellidos: full.split(" ")[1],
    role: i === 4 ? "PROFESOR" : i === 5 ? "ADMINISTRADOR" : "ALUMNO",
    email: "persona" + i + "@example.org",
    imagen: null,
    observaciones: "Puntualidad y buena compañía",
    vehiculo: "Compacto azul",
  }));
  const state = { user: users[0], writes: [], requests: [] };
  const team = (i) => ({
    idEquipo: 21 + i,
    idEvento: 1,
    idOwner: i + 2,
    nombre: ["Bit a bit", "Nodo Sur", "Código abierto"][i],
    miembros: [
      { ...users[i + 1], estado: "confirmado", idMiembroEquipo: 3 + i },
    ],
    maxMiembros: 5,
    ideaProyecto: [
      "Un mapa de rutas accesibles al campus",
      "Movilidad compartida entre estudiantes",
      "Tecnología para el barrio",
    ][i],
  });
  const titles = [
    "Hackathon de movilidad",
    "Diseño de interfaces",
    "Encuentro de antiguos alumnos",
    "Taller de React",
    "Datos para el barrio",
    "Automatiza con Python",
    "Reto de accesibilidad",
    "Jornada de empleo",
    "Club de lectura",
  ];
  const events = titles.map((titulo, i) => ({
    idEvento: i + 1,
    titulo,
    ubicacion: i % 2 ? "Aula 12" : "Salón de actos · Tajamar",
    fechaHora:
      "2030-01-" +
      [4, 8, 11, 15, 17, 21, 24, 28, 2][i].toString().padStart(2, "0") +
      "T11:00:00+01:00",
    tipo: [0, 4, 6].includes(i) ? "hackathon" : "evento",
    maxPorGrupo: 5,
    categorias: [],
    equipos: i
      ? [4, 6].includes(i)
        ? [
            {
              ...team(1),
              idEvento: i + 1,
              idEquipo: 30 + i,
              nombre: i === 4 ? "Datos abiertos" : "Contraste",
            },
          ]
        : []
      : [team(0), team(1), team(2)],
    asistentes: i ? [users[0], users[1]] : users.slice(1, 4),
    idOrganizador: 2,
    nombreOrganizador: "Leo Vidal",
    descripcion: i
      ? "Una sesión práctica para aprender en comunidad."
      : "Forma un equipo y diseña una solución para mejorar los desplazamientos al campus.",
  }));
  const rides = [4, 7, 8, 9, 10, 11, 14, 15, 16, 17, 2, 18, 19, 20, 22].map(
    (day, i) => ({
      idTrayecto: i + 1,
      idSerie: i >= 1 && i <= 9 ? "serie-" + Math.floor((i - 1) / 3) : null,
      idEvento: i === 0 ? 1 : null,
      idConductor: 2,
      nombreConductor: "Leo",
      apellidosConductor: "Vidal",
      fechaHora: "2030-01-" + String(day).padStart(2, "0") + "T08:00:00+01:00",
      origen: ["Atocha", "Pacífico", "Retiro", "Vallecas"][
        Math.ceil(i / 3) % 4
      ],
      destino: "Tajamar",
      origenLatitud: 40.406,
      origenLongitud: -3.69,
      destinoLatitud: 40.396916,
      destinoLongitud: -3.649841,
      plazasTotales: 3,
      observacionesConductor: "Salida junto a la estación.",
      solicitudes:
        i < 4
          ? [
              {
                idSolicitud: i + 1,
                idPasajero: 1,
                nombrePasajero: "Ana",
                estado: i === 1 ? "pendiente" : "aceptada",
                fechaSolicitud: "2030-01-01T10:00:00Z",
              },
            ]
          : [],
    }),
  );
  const notice = {
    idNotificacion: 33,
    idEquipo: 21,
    idEvento: 1,
    idCursosUsuariosEmisor: 1,
    nombreEmisor: "Ana Torres",
    estado: "pendiente",
    tipo: "team_update",
    modoInteraccion: "interactiva",
    titulo: "Solicitud de acceso al equipo",
    mensaje: "Ana solicita unirse a Bit a bit.",
    fechaCreacion: "2030-01-03T09:00:00Z",
    leida: false,
  };
  await page.route("**/*", (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname;
    if (!["localhost", "127.0.0.1"].includes(url.hostname))
      return route.abort();
    if (!path.startsWith("/api/")) return route.continue();
    if (path === "/api/auth/login")
      return route.fulfill({ json: { token: "fixture", user: state.user } });
    if (req.method() !== "GET") {
      state.writes.push(path);
      if (path.endsWith("/solicitudes")) state.requests = [notice];
      if (path.endsWith("/responder")) {
        if (req.postDataJSON().decision === "accepted") {
          events[0].asistentes.push(users[0]);
          events[0].equipos[0].miembros.push({
            ...users[0],
            estado: "confirmado",
            idMiembroEquipo: 13,
          });
        }
        state.requests = [];
      }
      return route.fulfill({ status: 204 });
    }
    const data = {
      "/api/auth/me": state.user,
      "/api/usuarios": users,
      "/api/perfil": {
        usuario: { ...state.user, perfil: users[0] },
        contadores: {
          eventosInscritos: 8,
          eventosOrganizados: 0,
          trayectosComoConductor: 0,
          trayectosComoPasajero: 3,
        },
      },
      "/api/eventos": events,
      "/api/trayectos": rides,
      "/api/eventos/1/solicitudes-equipo": state.requests,
      "/api/notificaciones/bandeja": {
        items: state.user.idCursosUsuarios === 2 ? state.requests : [],
        totalNoLeidas:
          state.user.idCursosUsuarios === 2 ? state.requests.length : 0,
      },
      "/api/actividad": [
        {
          idActividad: 1,
          categoria: "ride",
          titulo: "Plaza confirmada",
          detalle: "Atocha → Tajamar",
          fechaRegistro: "2030-01-02T18:00:00Z",
          tono: "success",
          etiquetaEstado: "Pasajero",
        },
      ],
    };
    if (/^\/api\/eventos\/\d+$/.test(path))
      return route.fulfill({
        json: {
          ...events[Number(path.split("/").pop()) - 1],
          trayectos: rides.filter(
            (r) => r.idEvento === Number(path.split("/").pop()),
          ),
        },
      });
    return route.fulfill({ json: data[path] ?? [] });
  });
  return { state, users, events, rides };
}
