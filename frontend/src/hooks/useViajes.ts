import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  trayectosList,
  trayectosCreate,
  trayectosUpdate,
  trayectosDelete,
  trayectosCreateSolicitud,
  trayectosCancelMySolicitud,
  trayectosRespondSolicitud,
  eventosList,
  usuariosList,
} from '../api/generated/api';
import type { TrayectoDto, CreateTrayectoRequestDto, UpdateTrayectoRequestDto, EventoDto, UsuarioCampusDto, SolicitudDecision, ProblemDetailsDto } from '../api/generated/models';
import type { RideTrip, RideRequest, RideFilter, RidePayload } from '../types/viajes';
import {
  mapSolicitudEstado,
  extractDate,
  extractTime,
  combineDateTime,
} from '../types/viajes';

interface UseViajesReturn {
  // Data
  rides: RideTrip[];
  events: EventoDto[];
  users: UsuarioCampusDto[];
  currentUserId: string | null;

  // Loading states
  isLoadingRides: boolean;
  isLoadingEvents: boolean;
  isLoadingUsers: boolean;
  isMutating: boolean;

  // Error states
  ridesError: string | null;
  eventsError: string | null;
  usersError: string | null;
  mutationError: string | null;
  clearMutationError: () => void;

  // Filters
  filter: RideFilter;
  setFilter: (filter: RideFilter) => void;
  eventFilter: string;
  setEventFilter: (eventId: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;

  // Filtered rides (computed)
  filteredRides: RideTrip[];

  // Mutations
  createRide: (data: RidePayload, rule?: CreateTrayectoRequestDto['recurrencia']) => Promise<number>;
  updateRide: (rideId: string, data: RidePayload) => Promise<void>;
  deleteRide: (rideId: string) => Promise<void>;
  requestSeat: (rideId: string) => Promise<void>;
  cancelRequest: (rideId: string) => Promise<void>;
  respondToRequest: (rideId: string, requestId: string, decision: 'aceptada' | 'rechazada') => Promise<void>;
  refreshRides: () => Promise<void>;

  // Helpers
  getUserProfile: (userId: string) => UsuarioCampusDto | undefined;
  getEventTitle: (eventId: string) => string | undefined;
}

export function useViajes(currentUserId: string | null, initialEventFilter?: number): UseViajesReturn {
  // Raw data from API
  const [rawRides, setRawRides] = useState<TrayectoDto[]>([]);
  const [events, setEvents] = useState<EventoDto[]>([]);
  const [users, setUsers] = useState<UsuarioCampusDto[]>([]);

  // Loading states
  const [isLoadingRides, setIsLoadingRides] = useState(true);
  const [isLoadingEvents, setIsLoadingEvents] = useState(true);
  const [isLoadingUsers, setIsLoadingUsers] = useState(true);
  const [isMutating, setIsMutating] = useState(false);

  // Error states
  const [ridesError, setRidesError] = useState<string | null>(null);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);

  // Filters
  const [filter, setFilter] = useState<RideFilter>('all');
  const [eventFilter, setEventFilter] = useState(initialEventFilter?.toString() ?? 'all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Build lookup maps
  const userMap = useMemo(() => {
    const map = new Map<string, UsuarioCampusDto>();
    users.forEach((u) => map.set(String(u.idCursosUsuarios), u));
    return map;
  }, [users]);

  const eventMap = useMemo(() => {
    const map = new Map<string, EventoDto>();
    events.forEach((e) => map.set(String(e.idEvento), e));
    return map;
  }, [events]);

  // Convert API TrayectoDto to UI RideTrip
  const rides = useMemo((): RideTrip[] => {
    return rawRides.map((trayecto): RideTrip => {
      const requests: RideRequest[] = trayecto.solicitudes.map((sol) => ({
        id: String(sol.idSolicitud),
        idSolicitud: sol.idSolicitud,
        passengerId: String(sol.idPasajero),
        idUsuarioPasajero: sol.idUsuarioPasajero ?? null,
        nombrePasajero: sol.nombrePasajero,
        apellidosPasajero: sol.apellidosPasajero ?? null,
        emailPasajero: sol.emailPasajero ?? null,
        imagenPasajero: sol.imagenPasajero ?? null,
        observacionesPasajero: sol.observacionesPasajero ?? null,
        estado: mapSolicitudEstado(sol.estado),
        fechaSolicitud: sol.fechaSolicitud,
        fechaRespuesta: sol.fechaRespuesta ?? null,
      }));

      return {
        id: String(trayecto.idTrayecto),
        idSerie: trayecto.idSerie,
        departure: trayecto.fechaHora,
        returnAt: trayecto.fechaHoraVuelta,
        idTrayecto: trayecto.idTrayecto,
        driverId: String(trayecto.idConductor),
        idUsuarioConductor: trayecto.idUsuarioConductor ?? null,
        nombreConductor: trayecto.nombreConductor,
        apellidosConductor: trayecto.apellidosConductor ?? null,
        emailConductor: trayecto.emailConductor ?? null,
        imagenConductor: trayecto.imagenConductor ?? null,
        vehiculoConductor: trayecto.vehiculoConductor ?? null,
        eventId: trayecto.idEvento ? String(trayecto.idEvento) : null,
        eventTitle: trayecto.tituloEvento ?? null,
        origen: trayecto.origen,
        destino: trayecto.destino,
        origenLatitud: trayecto.origenLatitud ?? undefined,
        origenLongitud: trayecto.origenLongitud ?? undefined,
        destinoLatitud: trayecto.destinoLatitud ?? undefined,
        destinoLongitud: trayecto.destinoLongitud ?? undefined,
        date: extractDate(trayecto.fechaHora),
        time: extractTime(trayecto.fechaHora),
        hasReturn: trayecto.tieneVuelta,
        returnDate: trayecto.fechaHoraVuelta ? extractDate(trayecto.fechaHoraVuelta) : undefined,
        returnTime: trayecto.fechaHoraVuelta ? extractTime(trayecto.fechaHoraVuelta) : undefined,
        totalSeats: trayecto.plazasTotales,
        splitExpenses: trayecto.dividirGastos,
        driverObservations: trayecto.observacionesConductor,
        requests,
      };
    });
  }, [rawRides, userMap]);

  // Filter rides
  const filteredRides = useMemo(() => {
    return rides.filter((ride) => {
      const acceptedCount = ride.requests.filter((r) => r.estado === 'aceptada').length;
      const seatsLeft = Math.max(0, ride.totalSeats - acceptedCount);
      const isDriver = ride.driverId === currentUserId;
      const isPassenger = ride.requests.some((r) => r.passengerId === currentUserId);

      if (filter === 'available' && seatsLeft === 0) return false;
      if (filter === 'split' && !ride.splitExpenses) return false;
      if (filter === 'roundtrip' && !ride.hasReturn) return false;
      if (filter === 'mine' && !isDriver && !isPassenger) return false;
      if (eventFilter === 'none') {
        if (ride.eventId) return false;
      } else if (eventFilter !== 'all' && ride.eventId !== eventFilter) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const driverName = userMap.get(ride.driverId)?.nombre.toLowerCase() ?? '';
        const linkedTitle = (ride.eventTitle ?? (ride.eventId ? eventMap.get(ride.eventId)?.titulo : '') ?? '').toLowerCase();
        const matches =
          ride.origen.toLowerCase().includes(q) ||
          ride.destino.toLowerCase().includes(q) ||
          ride.driverObservations.toLowerCase().includes(q) ||
          driverName.includes(q) ||
          linkedTitle.includes(q);
        if (!matches) return false;
      }

      return true;
    });
  }, [rides, filter, eventFilter, searchQuery, currentUserId, userMap, eventMap]);

  // Fetch functions
  const fetchRides = useCallback(async () => {
    setIsLoadingRides(true);
    setRidesError(null);
    try {
      // Keep every date in a series available even when the visible list is filtered.
      const response = await trayectosList();
      if (response.status === 200) {
        setRawRides(response.data);
      } else {
        const detail = 'detail' in response.data ? (response.data.detail ?? 'Error al cargar trayectos') : 'Error al cargar trayectos';
        setRidesError(detail);
      }
    } catch (err) {
      setRidesError(err instanceof Error ? err.message : 'Error de red al cargar trayectos');
    } finally {
      setIsLoadingRides(false);
    }
  }, []);

  const fetchEvents = useCallback(async () => {
    setIsLoadingEvents(true);
    setEventsError(null);
    try {
      const response = await eventosList();
      if (response.status === 200) {
        setEvents(response.data);
      } else {
        const detail = 'detail' in response.data ? (response.data.detail ?? 'Error al cargar eventos') : 'Error al cargar eventos';
        setEventsError(detail);
      }
    } catch (err) {
      setEventsError(err instanceof Error ? err.message : 'Error de red al cargar eventos');
    } finally {
      setIsLoadingEvents(false);
    }
  }, []);

  const fetchUsers = useCallback(async () => {
    setIsLoadingUsers(true);
    setUsersError(null);
    try {
      const response = await usuariosList();
      if (response.status === 200) {
        setUsers(response.data);
      } else {
        const detail = 'detail' in response.data ? (response.data.detail ?? 'Error al cargar usuarios') : 'Error al cargar usuarios';
        setUsersError(detail);
      }
    } catch (err) {
      setUsersError(err instanceof Error ? err.message : 'Error de red al cargar usuarios');
    } finally {
      setIsLoadingUsers(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    fetchRides();
  }, [fetchRides]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // Mutation helpers - use a more permissive type to handle Orval's union response types
  const handleMutation = useCallback(async <T>(
    mutationFn: () => Promise<{ status: number; data: unknown; headers: Headers }>,
    errorMessage: string
  ): Promise<T> => {
    setIsMutating(true);
    setMutationError(null);
    try {
      const response = await mutationFn();
      if (response.status >= 200 && response.status < 300) {
        return response.data as T;
      } else {
        const detail = response.data && typeof response.data === 'object' && 'detail' in response.data
          ? (response.data as ProblemDetailsDto).detail
          : errorMessage;
        setMutationError(detail ?? errorMessage);
        throw new Error(detail ?? errorMessage);
      }
    } catch (err) {
      if (!mutationError) {
        setMutationError(err instanceof Error ? err.message : errorMessage);
      }
      throw err;
    } finally {
      setIsMutating(false);
    }
  }, [mutationError]);

  // Mutations
  const createRide = useCallback(async (data: RidePayload, rule?: CreateTrayectoRequestDto['recurrencia']) => {
    if (!currentUserId) throw new Error('Usuario no autenticado');

    const payload: CreateTrayectoRequestDto = {
      recurrencia: rule,
      idEvento: data.eventId ? Number(data.eventId) : null,
      origen: data.origen,
      destino: data.destino,
      origenLatitud: data.origenLatitud,
      origenLongitud: data.origenLongitud,
      destinoLatitud: data.destinoLatitud,
      destinoLongitud: data.destinoLongitud,
      fechaHora: combineDateTime(data.date, data.time),
      tieneVuelta: data.hasReturn,
      fechaHoraVuelta: data.hasReturn && data.returnDate && data.returnTime
        ? combineDateTime(data.returnDate, data.returnTime)
        : null,
      plazasTotales: data.totalSeats,
      dividirGastos: data.splitExpenses,
      observacionesConductor: data.driverObservations,
    };

    const created = await handleMutation<TrayectoDto>(
      () => trayectosCreate(payload),
      'Error al crear trayecto'
    );
    if (rule) await fetchRides();
    else setRawRides(current => [created, ...current.filter(ride => ride.idTrayecto !== created.idTrayecto)]);
    return created.idTrayecto;
  }, [currentUserId, handleMutation, fetchRides]);

  const updateRide = useCallback(async (rideId: string, data: RidePayload) => {
    const payload: UpdateTrayectoRequestDto = {
      idEvento: data.eventId ? Number(data.eventId) : null,
      origen: data.origen,
      destino: data.destino,
      origenLatitud: data.origenLatitud,
      origenLongitud: data.origenLongitud,
      destinoLatitud: data.destinoLatitud,
      destinoLongitud: data.destinoLongitud,
      fechaHora: combineDateTime(data.date, data.time),
      tieneVuelta: data.hasReturn,
      fechaHoraVuelta: data.hasReturn && data.returnDate && data.returnTime
        ? combineDateTime(data.returnDate, data.returnTime)
        : null,
      plazasTotales: data.totalSeats,
      dividirGastos: data.splitExpenses,
      observacionesConductor: data.driverObservations,
    };

    const updated = await handleMutation<TrayectoDto>(
      () => trayectosUpdate(Number(rideId), payload),
      'Error al actualizar trayecto'
    );
    setRawRides(current => current.map(ride => ride.idTrayecto === updated.idTrayecto ? updated : ride));
  }, [handleMutation]);

  const deleteRide = useCallback(async (rideId: string) => {
    await handleMutation<void>(
      () => trayectosDelete(Number(rideId)),
      'Error al eliminar trayecto'
    );
    await fetchRides();
  }, [handleMutation, fetchRides]);

  const requestSeat = useCallback(async (rideId: string) => {
    await handleMutation<{ idSolicitud: number }>(
      () => trayectosCreateSolicitud(Number(rideId)),
      'Error al solicitar plaza'
    );
    await fetchRides();
  }, [handleMutation, fetchRides]);

  const cancelRequest = useCallback(async (rideId: string) => {
    await handleMutation<void>(
      () => trayectosCancelMySolicitud(Number(rideId)),
      'Error al retirar solicitud'
    );
    await fetchRides();
  }, [handleMutation, fetchRides]);

  const respondToRequest = useCallback(async (rideId: string, requestId: string, decision: 'aceptada' | 'rechazada') => {
    const payload: { estado: SolicitudDecision } = { estado: decision };
    await handleMutation<{ idSolicitud: number; estado: SolicitudDecision }>(
      () => trayectosRespondSolicitud(Number(rideId), Number(requestId), payload),
      'Error al responder a la solicitud'
    );
    await fetchRides();
  }, [handleMutation, fetchRides]);

  const refreshRides = useCallback(async () => {
    await fetchRides();
  }, [fetchRides]);

  // Helpers
  const getUserProfile = useCallback((userId: string) => userMap.get(userId), [userMap]);
  const getEventTitle = useCallback((eventId: string) => eventMap.get(eventId)?.titulo, [eventMap]);

  return {
    // Data
    rides,
    events,
    users,
    currentUserId,
    // Loading
    isLoadingRides,
    isLoadingEvents,
    isLoadingUsers,
    isMutating,
    // Errors
    ridesError,
    eventsError,
    usersError,
    mutationError,
    clearMutationError: () => setMutationError(null),
    // Filters
    filter,
    setFilter,
    eventFilter,
    setEventFilter,
    searchQuery,
    setSearchQuery,
    // Computed
    filteredRides,
    // Mutations
    createRide,
    updateRide,
    deleteRide,
    requestSeat,
    cancelRequest,
    respondToRequest,
    refreshRides,
    // Helpers
    getUserProfile,
    getEventTitle,
  };
}
