import { hasEnded, PeriodFilter, usePeriod } from './PeriodFilter';
import { canModerate } from '../lib/moderation';
import { RepeatFields, SeriesDialog, initialRule, previewDates } from './RideSeries';
import { CarFront as SectionIcon } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Car,
  Check,
  Clock,
  MapPin,
  Pencil,
  Plus,
  Repeat,
  Search,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import type { RideTrip, RideRequest } from '../types/viajes';
import type { EventoDto, UsuarioCampusDto } from '../api/generated/models';
import { Avatar } from './Avatar';
import { ViajesMap } from './ViajesMap';
import { RideLocationEditor } from './RideLocationEditor';
import { TAJAMAR, samePoint, stopsFor, type Point, type Stop } from '../lib/ride-locations';
import { useViajes } from '../hooks/useViajes';
import { useAuth } from '../context/AuthContext';

interface ViajesViewProps {
  initialRideId?: number | null;
  initialEventFilter?: number;
  revision?: number;
  onNavigateToEvents: () => void;
}

function formatRideDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  return `${d} ${months[m - 1]} ${y}`;
}

const OBSERVATION_SUGGESTIONS = [
  'No se permite fumar',
  'Escucho música rock en el trayecto',
  'Ambiente tranquilo para estudiar',
  'Espacio libre para mochilas',
] as const;

export function ViajesView({ onNavigateToEvents, initialRideId, initialEventFilter, revision }: ViajesViewProps) {
  const { user: authUser } = useAuth();
  const currentUserId = authUser ? String(authUser.idCursosUsuarios) : null;

  const {
    rides,
    events,
    users,
    isLoadingRides,
    isLoadingEvents,
    isLoadingUsers,
    isMutating,
    ridesError,
    eventsError,
    usersError,
    mutationError,
    clearMutationError,
    filter,
    setFilter,
    eventFilter,
    setEventFilter,
    searchQuery,
    setSearchQuery,
    filteredRides,
    createRide,
    updateRide,
    deleteRide,
    requestSeat,
    cancelRequest,
    respondToRequest,
    refreshRides,
  } = useViajes(currentUserId, initialEventFilter);

  const previousRevision = useRef(revision);
  useEffect(() => {
    if (previousRevision.current === revision) return;
    previousRevision.current = revision;
    void refreshRides();
  }, [revision, refreshRides]);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingRideId, setEditingRideId] = useState<string | null>(null);
  const [showMap, setShowMap] = useState(true);
  const [selectedRideId, setSelectedRideId] = useState<string | null>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);

  // Create/Edit ride form state
  const [stops, setStops] = useState<[Stop, Stop]>([{ label: '' }, TAJAMAR]);
  const [draft, setDraft] = useState<Point>();
  const period = usePeriod();
  const [chosenDates, setChosenDates] = useState<Record<string, string>>({});
  const grouped = new Map<string, RideTrip[]>();
  for (const ride of filteredRides) {
    if (!period.includes(ride.departure, ride.returnAt)) continue;
    const key = ride.idSerie ?? ride.id;
    const dates = grouped.get(key);
    if (dates) dates.push(ride);
    else grouped.set(key, [ride]);
  }

  const visibleRides = Array.from(grouped.values(), dates => {
    dates.sort((a, b) => Date.parse(a.departure) - Date.parse(b.departure));
    const selected = chosenDates[dates[0]?.idSerie ?? ''] ?? initialRideId?.toString();
    return dates.find(r => r.id === selected)
      ?? dates.find(r => Date.parse(r.departure) >= period.now)
      ?? dates.at(-1);
  }).filter((ride): ride is RideTrip => !!ride)
    .sort((a, b) => Date.parse(a.departure) - Date.parse(b.departure));
  const selectedRide = visibleRides.find(r => r.id === selectedRideId);
  const revealMap = useRef(false);
  const [date, setDate] = useState<string>(() => {
    const today = new Date();
    return today.toISOString().split('T')[0] ?? '';
  });
  const [time, setTime] = useState<string>('08:45');
  const [hasReturn, setHasReturn] = useState<boolean>(false);
  const [returnDate, setReturnDate] = useState<string>(() => {
    const today = new Date();
    return today.toISOString().split('T')[0] ?? '';
  });
  const [returnTime, setReturnTime] = useState<string>('18:30');
  const [eventId, setEventId] = useState<string>('');
  const [totalSeats, setTotalSeats] = useState<number>(3);
  const [splitExpenses, setSplitExpenses] = useState<boolean>(true);
  const [driverObservations, setDriverObservations] = useState('');
  const [repeat, setRepeat] = useState(initialRule);
  const [series, setSeries] = useState<string | null>(null);
  const [removing, setRemoving] = useState<RideTrip | null>(null);
  const removalDialog = useRef<HTMLDialogElement>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (removing) removalDialog.current?.showModal();
  }, [removing]);

  async function confirmRemoval() {
    if (!removing || deleting || isMutating) return;
    setDeleting(true);
    try {
      await deleteRide(removing.id);
      setRemoving(null);
    } catch {
      // useViajes exposes the failure through mutationError for an in-place retry.
    } finally {
      setDeleting(false);
    }
  }
  const publicationId = useRef('');
  const dates = previewDates(date, repeat);
  const [formError, setFormError] = useState('');
  useEffect(() => {
    if (!showCreateModal) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isMutating) setShowCreateModal(false);
    };
    document.addEventListener('keydown', close);
    return () => {
      document.body.style.overflow = before;
      document.removeEventListener('keydown', close);
    };
  }, [showCreateModal, isMutating]);

  useEffect(() => {
    if (isLoadingRides) return;
    if (!selectedRide) setSelectedRideId(null);
    if (showMap && revealMap.current && mapContainerRef.current) {
      mapContainerRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      revealMap.current = false;
    }
  }, [selectedRide, showMap, isLoadingRides]);

  function showRideOnMap(id: string) {
    setSelectedRideId(id);
    setShowMap(true);
    if (mapContainerRef.current) {
      mapContainerRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      revealMap.current = true;
    }
  }

  const located = useRef(false);
  const [missingRide, setMissingRide] = useState(false);
  useEffect(() => {
    if (!initialRideId || located.current || isLoadingRides || isLoadingUsers || isLoadingEvents || ridesError) return;
    const linked = rides.find(r => r.idTrayecto === initialRideId);
    if (linked && !period.includes(linked.departure, linked.returnAt)) {
      period.setHidePast(false);
      return;
    }
    located.current = true;
    const ride = document.getElementById('ride-' + initialRideId);
    if (!ride) {
      setMissingRide(true);
      return;
    }
    setSelectedRideId(String(initialRideId));
    ride.focus();
  }, [initialRideId, isLoadingRides, isLoadingUsers, isLoadingEvents, ridesError, rides, period.hidePast]);



  const profileMap = useMemo(() => {
    const map = new Map<string, UsuarioCampusDto>();
    users.forEach((p) => map.set(String(p.idCursosUsuarios), p));
    return map;
  }, [users]);

  const eventMap = useMemo(() => {
    const map = new Map<string, EventoDto>();
    events.forEach((e) => map.set(String(e.idEvento), e));
    return map;
  }, [events]);

  const handleAddSuggestion = (snippet: string) => {
    setDriverObservations((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return `${snippet}.`;
      if (trimmed.toLowerCase().includes(snippet.toLowerCase())) return prev;
      return `${trimmed.replace(/\.$/, '')}. ${snippet}.`;
    });
  };

  const moderator = canModerate(authUser?.role);
  const isPast = (ride: RideTrip) => hasEnded(ride.departure, ride.returnAt, period.now);
  const filteredEvent = eventMap.get(eventFilter);
  const eventClosed = filteredEvent && hasEnded(filteredEvent.fechaHora, filteredEvent.fechaHoraFin, period.now);

  const openCreateRideModal = () => {
    const presetEventId = eventFilter !== 'all' ? eventFilter : '';
    const presetEvent = presetEventId ? eventMap.get(presetEventId) : undefined;
    const presetDate = presetEvent ? (presetEvent.fechaHora.split('T')[0] ?? date) : date;
    setEditingRideId(null);
    setStops([{ label: '' }, TAJAMAR]);
    setDraft(undefined);
    setDate(presetDate);
    setTime('08:45');
    setHasReturn(false);
    setReturnDate(presetDate);
    setReturnTime('18:30');
    setRepeat(initialRule);
    publicationId.current = '';
    setEventId(presetEventId);
    setTotalSeats(3);
    setSplitExpenses(true);
    setDriverObservations('');
    setFormError('');
    setShowCreateModal(true);
  };

  const openEditRideModal = (ride: RideTrip) => {
    setEditingRideId(ride.id);
    setStops(stopsFor(ride));
    setDraft(undefined);
    setDate(ride.date);
    setTime(ride.time);
    setHasReturn(ride.hasReturn);
    setReturnDate(ride.returnDate ?? ride.date);
    setReturnTime(ride.returnTime ?? '18:30');
    setRepeat(initialRule);
    setEventId(ride.eventId ?? '');
    setTotalSeats(ride.totalSeats);
    setSplitExpenses(ride.splitExpenses);
    setDriverObservations(ride.driverObservations);
    setFormError('');
    setShowCreateModal(true);
  };

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isMutating) return;
    const [start, end] = stops;
    const existing = rides.find(r => r.id === editingRideId);
    if (existing && isPast(existing) && !moderator) {
      setFormError('El trayecto ha finalizado.');
      return;
    }
    const unchanged = existing && (existing.eventId ?? '') === eventId &&
      stopsFor(existing).every((previous, i) => previous.label === stops[i]?.label &&
        ((!previous.point && !stops[i]?.point) || samePoint(previous.point, stops[i]?.point)));
    if (draft) {
      setFormError('Confirma o descarta el punto del mapa antes de continuar.');
      return;
    }
    if (!unchanged && (!start.point || !end.point)) {
      setFormError('Confirma la salida y el destino con la búsqueda o en el mapa.');
      return;
    }
    if (
      samePoint(start.point, end.point) ||
      (start.label.trim() !== '' &&
        start.label.trim().toLowerCase() === end.label.trim().toLowerCase())
    ) {
      setFormError('El origen y el destino no pueden ser la misma localización.');
      return;
    }
    if (!unchanged && !eventId && !stops.some(value => samePoint(value.point, TAJAMAR.point))) {
      setFormError('Elige Tajamar como salida o destino, o vincula un evento.');
      return;
    }
    if (totalSeats < 1 || totalSeats > 8) {
      setFormError('Las plazas deben estar entre 1 y 8.');
      return;
    }

    if (hasReturn) {
      if (!returnTime.trim()) {
        setFormError('Indica la hora de vuelta si activas ida y vuelta.');
        return;
      }
      const outboundIso = `${date}T${time}`;
      const returnIso = `${returnDate || date}T${returnTime}`;
      if (returnIso <= outboundIso) {
        setFormError('La fecha y hora de vuelta debe ser posterior a la ida.');
        return;
      }
    }

    const ridePayload = {
      origen: start.label.trim(),
      destino: end.label.trim(),
      origenLatitud: start.point?.lat,
      origenLongitud: start.point?.lng,
      destinoLatitud: end.point?.lat,
      destinoLongitud: end.point?.lng,
      date,
      time,
      hasReturn,
      returnDate: hasReturn ? returnDate || date : undefined,
      returnTime: hasReturn ? returnTime : undefined,
      eventId: eventId || undefined,
      totalSeats: Number(totalSeats),
      splitExpenses,
      driverObservations:
        driverObservations.trim() || 'Sin observaciones.',
    };

    try {
      if (editingRideId) {

        const acceptedCount = existing
          ? existing.requests.filter((r) => r.estado === 'aceptada').length
          : 0;
        if (Number(totalSeats) < acceptedCount) {
          setFormError(
            `Ya hay ${acceptedCount} pasajeros aceptados; no puedes reducir a menos plazas.`
          );
          return;
        }
        await updateRide(editingRideId, ridePayload);
      } else {
        if (repeat.enabled && (!dates.length || dates.length > 90)) {
          setFormError('Elige entre 1 y 90 salidas y una fecha final.');
          return;
        }
        if (repeat.enabled && !publicationId.current) publicationId.current = crypto.randomUUID();
        const id = await createRide(ridePayload, repeat.enabled ? {
          idSerie: publicationId.current, hasta: repeat.until, diasSemana: repeat.days,
        } : undefined);
        setSelectedRideId(String(id));
      }
      if (editingRideId) setSelectedRideId(editingRideId);
      period.setPeriod('all');
      setFilter('all');
      if (eventFilter !== eventId) setEventFilter('all');
      setSearchQuery('');
      setShowMap(true);
      revealMap.current = true;
      setEditingRideId(null);
      setDriverObservations('');
      setFormError('');
      setShowCreateModal(false);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "No se pudo guardar el trayecto.");
    }
  };

  const renderRequestStatusLabel = (status: RideRequest['estado']) => {
    if (status === 'aceptada') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-300">
          <Check className="w-3.5 h-3.5" />
          Plaza aceptada
        </span>
      );
    }
    if (status === 'rechazada') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-300">
          <X className="w-3.5 h-3.5" />
          Solicitud rechazada
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-300">
        <Clock className="w-3.5 h-3.5" />
        Pendiente de revisión del conductor
      </span>
    );
  };

  // Loading state
  if (isLoadingRides || isLoadingEvents || isLoadingUsers) {
    return (
      <section className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 section-heading">
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
              <SectionIcon aria-hidden="true" />
              Trayectos Compartidos
            </h1>
            <p className="text-sm text-slate-400">
              Publica rutas de ida o ida y vuelta, vincúlalas a un evento o solicita plaza
              revisando las observaciones del conductor.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateToEvents}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-300 bg-[#111827] border border-slate-800 hover:border-slate-700 hover:text-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Ir a Eventos</span>
          </button>
        </div>

        <div className="flex items-center justify-center h-64 bg-[#111827] border border-slate-800 rounded-xl">
          <div className="flex flex-col items-center gap-3 text-slate-400">
            <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm">Cargando trayectos, eventos y usuarios...</p>
          </div>
        </div>
      </section>
    );
  }

  // Error state
  if (ridesError || eventsError || usersError) {
    return (
      <section className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 section-heading">
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
              <SectionIcon aria-hidden="true" />
              Trayectos Compartidos
            </h1>
            <p className="text-sm text-slate-400">
              Publica rutas de ida o ida y vuelta, vincúlalas a un evento o solicita plaza
              revisando las observaciones del conductor.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateToEvents}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-300 bg-[#111827] border border-slate-800 hover:border-slate-700 hover:text-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Ir a Eventos</span>
          </button>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-xl p-6 text-center space-y-3">
          <Car className="w-6 h-6 text-rose-400 mx-auto" />
          <div className="space-y-1">
            <p className="text-sm font-medium text-slate-200">Error al cargar datos</p>
            <p className="text-xs text-slate-400">
              {ridesError || eventsError || usersError}
            </p>
          </div>
          <button
            type="button"
            onClick={refreshRides}
            className="px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      {missingRide && <p role="status" className="text-sm text-amber-300">El viaje del aviso ya no está disponible.</p>}
      {/* Section Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 section-heading">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
            <SectionIcon aria-hidden="true" />
            Trayectos Compartidos
          </h1>
          <p className="text-sm text-slate-400">
            Publica rutas de ida o ida y vuelta, vincúlalas a un evento o solicita plaza
            revisando las observaciones del conductor.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onNavigateToEvents}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-300 bg-[#111827] border border-slate-800 hover:border-slate-700 hover:text-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Ir a Eventos</span>
          </button>

          <button
            type="button"
            onClick={openCreateRideModal}
            disabled={isMutating || eventClosed}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Publicar trayecto</span>
          </button>
        </div>
      </div>

      {/* Mutation Error Toast */}
      {mutationError && !removing && (
        <div className="bg-rose-500/10 border border-rose-500/30 rounded-lg p-4 text-rose-300 text-sm" role="alert">
          {mutationError}
        </div>
      )}

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Filtrar trayectos"
            className="flex flex-wrap items-center gap-1 p-1 bg-[#111827] border border-slate-800 rounded-lg w-fit"
          >
            {([
              { id: 'all', label: 'Todos' },
              { id: 'available', label: 'Con plazas' },
              { id: 'split', label: 'Dividir gastos' },
              { id: 'roundtrip', label: 'Ida y vuelta' },
              { id: 'mine', label: 'Mis viajes' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === tab.id
                    ? 'bg-slate-800 text-slate-50'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filtrar por evento vinculado"
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            className="bg-[#111827] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 max-w-[240px]"
          >
            <option value="all">Todos los eventos</option>
            <option value="none">Sin evento</option>
            {events.map((evt) => (
              <option key={evt.idEvento} value={String(evt.idEvento)}>
                {evt.titulo}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3 w-full xl:w-auto justify-end">
          <button
            type="button"
            onClick={() => setShowMap((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-300 bg-[#111827] border border-slate-800 hover:border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5 text-indigo-400" />
            <span>{showMap ? 'Ocultar mapa' : 'Mostrar mapa'}</span>
          </button>

          <div className="relative flex-1 xl:w-64">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar origen, destino o evento..."
              className="w-full bg-[#111827] border border-slate-800 rounded-lg pl-9 pr-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>
      </div>

      <PeriodFilter value={period} />

      {eventFilter !== 'all' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-400/40 bg-indigo-500/10 px-4 py-2 text-sm">
          <p role="status" className="min-w-0 break-words">
            Viajes de <strong>{eventMap.get(eventFilter)?.titulo ?? 'evento no disponible'}</strong>{eventClosed && ' · Evento finalizado'}
          </p>
          <button type="button" onClick={() => setEventFilter('all')}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-2 font-semibold text-indigo-200 hover:bg-indigo-500/20">
            <X size={16} aria-hidden="true" /> Quitar filtro de evento
          </button>
        </div>
      )}

      {/* Mapa del trayecto seleccionado */}
      {showMap && (
        <div ref={mapContainerRef} className="isolate">
          <ViajesMap stops={selectedRide ? stopsFor(selectedRide) : undefined}
            onClear={() => setSelectedRideId(null)}/>
        </div>
      )}

      {/* Rides Grid */}
      {visibleRides.length === 0 ? (
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-10 text-center space-y-3">
          <Car className="w-6 h-6 text-slate-500 mx-auto" />
          <div className="space-y-1">
            <p className="text-sm font-medium text-slate-200">
              No hay trayectos que coincidan con este filtro
            </p>
            <p className="text-xs text-slate-400">
              Prueba limpiando la búsqueda o publica un nuevo trayecto como conductor.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setFilter('all');
              setEventFilter('all');
              period.setPeriod('all');
              period.setHidePast(false);
              setSearchQuery('');
            }}
            className="px-4 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
          >
            Ver todos los trayectos
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {visibleRides.map((ride) => {
            const driver = profileMap.get(ride.driverId) ?? {
              nombre: ride.nombreConductor,
              imagen: ride.imagenConductor,
              vehiculo: ride.vehiculoConductor,
              curso: null,
            };
            const isDriver = ride.driverId === currentUserId;
            const closed = isPast(ride);
            const manage = moderator || (isDriver && !closed);
            const seriesId = ride.idSerie;
            const dates = seriesId ? grouped.get(seriesId) : undefined;
            const acceptedRequests = ride.requests.filter((r) => r.estado === 'aceptada');
            const pendingRequests = ride.requests.filter((r) => r.estado === 'pendiente');
            const seatsUsed = acceptedRequests.length;
            const seatsLeft = Math.max(0, ride.totalSeats - seatsUsed);
            const myRequest = ride.requests.find((r) => r.passengerId === currentUserId);
            const linkedEventTitle =
              ride.eventTitle ?? (ride.eventId ? eventMap.get(ride.eventId)?.titulo : undefined);

            const isMapSelected = showMap && selectedRideId === ride.id;

            return (
              <article
                key={ride.idSerie ?? ride.id}
                tabIndex={-1}
                id={'ride-' + ride.id}
                onClick={() => setSelectedRideId(ride.id)}
                className={`bg-[#111827] border rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-5 transition-colors ${
                  isMapSelected
                    ? 'border-indigo-500/70 ring-1 ring-indigo-500/30'
                    : 'border-slate-800'
                }`}
              >
                {closed && <span className="text-sm font-semibold text-slate-300">Trayecto finalizado</span>}
                {dates && seriesId && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-400/30 bg-indigo-500/10 p-3 text-sm">
                    <span className="font-semibold text-indigo-200">Recurrente · {dates.length} {dates.length === 1 ? 'salida' : 'salidas'}</span>
                    <label className="flex min-w-0 flex-wrap items-center gap-2">Fecha
                      <select className="max-w-full rounded-lg border bg-slate-900 p-2" value={ride.id}
                        onClick={event => event.stopPropagation()}
                        onChange={event => {
                          const id = event.target.value;
                          setChosenDates(previous => ({ ...previous, [seriesId]: id }));
                          setSelectedRideId(id);
                        }}>
                        {dates.map(date => <option key={date.id} value={date.id}>{formatRideDate(date.date)} · {date.time}</option>)}
                      </select>
                    </label>
                  </div>
                )}
                <div className="space-y-4">
                  {/* Top clean unboxed metadata line */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-tabular text-slate-200">
                        {formatRideDate(ride.date)} · {ride.time}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={ride.splitExpenses ? 'text-indigo-300' : 'text-slate-400'}>
                        {ride.splitExpenses ? 'Dividir gastos' : 'Sin reparto de gastos'}
                      </span>
                      {ride.hasReturn && ride.returnTime && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-emerald-300 font-mono-tabular">
                            <Repeat className="w-3 h-3" />
                            Vuelta{' '}
                            {ride.returnDate && ride.returnDate !== ride.date
                              ? `${formatRideDate(ride.returnDate)} `
                              : ''}
                            {ride.returnTime}
                          </span>
                        </>
                      )}
                    </div>
                    <span
                      className={`font-mono-tabular font-medium ${
                        seatsLeft > 0 ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {seatsLeft} / {ride.totalSeats} plazas libres
                    </span>
                  </div>

                  {/* Route Title + Focus on Map action */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 text-lg font-display font-bold text-slate-50 leading-snug min-w-0">
                      <span className="truncate">{ride.origen}</span>
                      <ArrowRight className="w-4 h-4 text-indigo-400 shrink-0" />
                      <span className="truncate">{ride.destino}</span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        showRideOnMap(ride.id);
                      }}
                      className="text-[11px] font-medium text-indigo-300 hover:text-indigo-200 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Ver en mapa
                    </button>
                  </div>

                  {linkedEventTitle && (
                    <div className="flex items-center gap-2 text-xs text-indigo-300">
                      <Calendar className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Para evento: {linkedEventTitle}</span>
                    </div>
                  )}

                  {/* Driver Info */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        src={driver.imagen ?? undefined}
                        name={driver.nombre}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-200 truncate">
                          {driver.nombre}
                          {isDriver ? ' (Tú · Conductor)' : ''}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {driver.curso ?? 'Sin curso'}
                          {driver.vehiculo ? ` · ${driver.vehiculo}` : ''}
                        </p>
                      </div>
                    </div>

                    {manage && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditRideModal(ride);
                          }}
                          aria-label="Editar trayecto"
                          title="Editar trayecto"
                          className="p-2 text-slate-300 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            clearMutationError();
                            setRemoving(ride);
                          }}
                          disabled={isMutating}
                          aria-haspopup="dialog"
                          aria-label="Eliminar trayecto"
                          title="Eliminar trayecto"
                          className="p-2 text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Driver Observations */}
                  <div className="pt-3 border-t border-slate-800/80 space-y-1.5">
                    <p className="text-[11px] font-medium text-slate-400">
                      Observaciones del conductor
                    </p>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {ride.driverObservations}
                    </p>
                  </div>

                  {/* Accepted passengers preview */}
                  {acceptedRequests.length > 0 && (
                    <div className="pt-2 border-t border-slate-800/60 flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-400">Pasajeros confirmados:</span>
                      <div className="flex items-center gap-1.5 flex-wrap justify-end">
                        {acceptedRequests.map((req) => {
                          const p = profileMap.get(req.passengerId);
                          if (!p) return null;
                          return (
                            <span
                              key={req.id}
                              className="inline-flex items-center gap-1.5 text-slate-200"
                            >
                              <Avatar
                                src={p.imagen ?? undefined}
                                name={p.nombre}
                                size="sm"
                              />
                              <span className="text-[11px]">{p.nombre.split(' ')[0]}</span>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Role-based Footer: Driver approval panel OR Passenger request controls */}
                {!closed && manage && (
                  <div className="pt-4 border-t border-slate-800 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-200">
                        Solicitudes de pasajeros ({ride.requests.length})
                      </span>
                      {pendingRequests.length > 0 && (
                        <span className="text-amber-300 font-medium font-mono-tabular">
                          {pendingRequests.length} por revisar
                        </span>
                      )}
                    </div>

                    {ride.requests.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Ningún estudiante ha solicitado plaza todavía.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {ride.requests.map((req) => {
                          const passenger = profileMap.get(req.passengerId);
                          if (!passenger) return null;

                          return (
                            <div
                              key={req.id}
                              className="p-3 rounded-lg bg-[#0B1120] border border-slate-800 space-y-2.5"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <Avatar
                                    src={passenger.imagen ?? undefined}
                                    name={passenger.nombre}
                                    size="sm"
                                  />
                                  <div className="min-w-0">
                                    <p className="text-xs font-medium text-slate-100 truncate">
                                      {passenger.nombre}
                                    </p>
                                    <p className="text-[11px] text-slate-400 truncate">
                                      {passenger.curso ?? 'Sin curso'}
                                    </p>
                                  </div>
                                </div>

                                <span
                                  className={`text-[11px] font-medium shrink-0 ${
                                    req.estado === 'aceptada'
                                      ? 'text-emerald-300'
                                      : req.estado === 'rechazada'
                                      ? 'text-rose-300'
                                      : 'text-amber-300'
                                  }`}
                                >
                                  {req.estado === 'aceptada'
                                    ? 'Aceptado'
                                    : req.estado === 'rechazada'
                                    ? 'Rechazado'
                                    : 'Pendiente'}
                                </span>
                              </div>

                              {/* Passenger's self-observations for the driver to evaluate */}
                              <div className="text-xs text-slate-300 leading-relaxed bg-[#111827]/70 p-2.5 rounded border border-slate-800/80">
                                <span className="block text-[10px] text-slate-400 mb-0.5">
                                  Observaciones de su perfil:
                                </span>
                                {passenger.observaciones || 'Sin observaciones en su perfil.'}
                              </div>

                              <div className="flex items-center justify-end gap-2">
                                {req.estado !== 'rechazada' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      respondToRequest(ride.id, req.id, 'rechazada')
                                    }
                                    disabled={isMutating}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-40 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer"
                                  >
                                    <UserX className="w-3.5 h-3.5" />
                                    <span>{req.estado === 'aceptada' ? 'Expulsar' : 'Rechazar'}</span>
                                  </button>
                                )}
                                {req.estado !== 'aceptada' && (
                                  <button
                                    type="button"
                                    disabled={seatsLeft === 0 || isMutating}
                                    onClick={() =>
                                      respondToRequest(ride.id, req.id, 'aceptada')
                                    }
                                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer"
                                  >
                                    <UserCheck className="w-3.5 h-3.5" />
                                    <span>{seatsLeft === 0 ? 'Sin plazas' : 'Aceptar'}</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
                {!closed && !isDriver && (
                  <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    {myRequest ? (
                      <>
                        {renderRequestStatusLabel(myRequest.estado)}
                        <button
                          type="button"
                          onClick={() => cancelRequest(ride.id)}
                          disabled={isMutating}
                          className="px-3.5 py-2 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {myRequest.estado === 'aceptada'
                            ? 'Liberar plaza'
                            : 'Retirar solicitud'}
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="text-[11px] text-slate-400">
                          El conductor revisará las observaciones de tu perfil
                        </span>
                        <button
                          type="button"
                          disabled={seatsLeft === 0 || isMutating}
                          onClick={() => requestSeat(ride.id)}
                          className="px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {seatsLeft === 0 ? 'Trayecto completo' : 'Solicitar plaza'}
                        </button>
                      </>
                    )}
                  </div>
                )}
                {!closed && ride.idSerie && !isDriver && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-700 p-3 text-sm text-indigo-200">
                    <span>Reservas de la serie</span>
                    {currentUserId && (
                      <button type="button" className="rounded-lg bg-indigo-600 px-3 py-2 font-semibold text-white hover:bg-indigo-500"
                        onClick={() => setSeries(ride.idSerie ?? null)}>
                        {myRequest ? 'Gestionar reservas' : 'Solicitar varios días'}
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {removing && (moderator || !isPast(removing)) && (
        <dialog
          ref={removalDialog}
          aria-labelledby="remove-ride-title"
          aria-describedby="remove-ride-route remove-ride-impact"
          onCancel={event => { if (deleting) event.preventDefault(); }}
          onClose={() => {
            clearMutationError();
            setRemoving(null);
          }}
          className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-700 bg-[#111827] p-5 text-slate-100 shadow-2xl backdrop:bg-black/70 sm:p-6"
        >
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-rose-500/15 p-3 text-rose-300">
              <Trash2 size={20} aria-hidden="true" />
            </span>
            <h2 id="remove-ride-title" className="text-xl font-bold">¿Eliminar trayecto?</h2>
          </div>
          <div id="remove-ride-route" className="my-4 space-y-1 rounded-xl bg-slate-800 p-4 text-sm">
            <p className="break-words font-semibold">{removing.origen} → {removing.destino}</p>
            <p>Salida · {formatRideDate(removing.date)} · {removing.time}</p>
            {removing.hasReturn && removing.returnTime && (
              <p>Vuelta · {formatRideDate(removing.returnDate || removing.date)} · {removing.returnTime}</p>
            )}
          </div>
          <div id="remove-ride-impact" className="space-y-2 text-sm leading-relaxed text-slate-300">
            {removing.idSerie && <p>Las demás fechas de la serie se conservarán.</p>}
            {removing.requests.some(r => r.estado === 'aceptada' || r.estado === 'pendiente') && (
              <p>Avisaremos a quienes tengan una plaza confirmada o una solicitud pendiente.</p>
            )}
            <p>Esta acción no se puede deshacer.</p>
          </div>
          {mutationError && <p role="alert" className="mt-3 text-sm text-rose-300">{mutationError}</p>}
          <div className="mt-6 flex flex-col gap-3 text-sm font-semibold sm:flex-row sm:justify-end">
            <button type="button" disabled={deleting} onClick={() => removalDialog.current?.close()}
              className="rounded-lg border border-slate-600 px-4 py-3 hover:bg-slate-800 disabled:opacity-50">
              Cancelar
            </button>
            <button type="button" disabled={deleting || isMutating} onClick={() => void confirmRemoval()}
              className="rounded-lg bg-rose-700 px-4 py-3 text-white hover:bg-rose-800 disabled:opacity-60">
              {deleting ? 'Eliminando…' : 'Eliminar trayecto'}
            </button>
          </div>
        </dialog>
      )}

      {series && currentUserId && (
        <SeriesDialog rides={rides.filter(r => r.idSerie === series && r.driverId !== currentUserId)}
          user={currentUserId} close={changed => {
            setSeries(null);
            if (changed) void refreshRides();
          }} />
      )}

      {/* Create / Edit Ride Modal */}
      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-ride-title"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-6xl max-h-[94dvh] flex flex-col bg-[#111827] border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between shrink-0">
              <h2 id="create-ride-title" className="font-display text-lg font-semibold text-slate-50">
                {editingRideId ? 'Editar trayecto' : 'Publicar trayecto como conductor'}
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                disabled={isMutating}
                aria-label="Cerrar modal"
                className="p-1.5 text-slate-400 hover:text-slate-100 rounded-md hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="flex min-h-0 flex-col">
              <div className="grid gap-6 overflow-y-auto overscroll-contain p-4 sm:p-5 lg:grid-cols-[1.12fr_1fr]">
              <RideLocationEditor stops={stops} linked={!!eventId} draft={draft} setDraft={setDraft}
                onChange={values => { setStops(values); setFormError(''); }}/>
              <div className="min-w-0 space-y-4">
              <h3 className="text-sm font-semibold text-slate-100">Detalles del viaje</h3>
              {!editingRideId && !eventId && (
                <RepeatFields start={date} rule={repeat} change={setRepeat} dates={dates} />
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="ride-date" className="block text-xs font-medium text-slate-300">
                    Fecha ida
                  </label>
                  <input
                    id="ride-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-[#0B1120] border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 font-mono-tabular focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="ride-time" className="block text-xs font-medium text-slate-300">
                    Hora ida
                  </label>
                  <input
                    id="ride-time"
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full bg-[#0B1120] border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 font-mono-tabular focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="ride-seats" className="block text-xs font-medium text-slate-300">
                    Plazas libres
                  </label>
                  <input
                    id="ride-seats"
                    type="number"
                    min={1}
                    max={8}
                    value={totalSeats}
                    onChange={(e) => setTotalSeats(Number(e.target.value))}
                    className="w-full bg-[#0B1120] border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 font-mono-tabular focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Optional Return Trip (TIENE_VUELTA + FECHA_HORA_VUELTA) */}
              <div className="p-3.5 rounded-lg bg-[#0B1120] border border-slate-800 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-0.5">
                    <label
                      htmlFor="ride-has-return"
                      className="text-xs font-medium text-slate-200 cursor-pointer"
                    >
                      Incluye trayecto de vuelta
                    </label>
                    <p className="text-[11px] text-slate-400">
                      Actívalo si regresas desde el destino con los mismos pasajeros.
                    </p>
                  </div>
                  <input
                    id="ride-has-return"
                    type="checkbox"
                    checked={hasReturn}
                    onChange={(e) => {
                      setHasReturn(e.target.checked);
                      if (e.target.checked && !returnDate) {
                        setReturnDate(date);
                      }
                    }}
                    className="mt-0.5 h-4 w-4 rounded border-slate-700 bg-slate-900 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />
                </div>

                {hasReturn && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-800/80">
                    <div className="space-y-1">
                      <label
                        htmlFor="ride-return-date"
                        className="block text-[11px] font-medium text-slate-300"
                      >
                        Fecha vuelta
                      </label>
                      <input
                        id="ride-return-date"
                        type="date"
                        value={returnDate}
                        min={date}
                        onChange={(e) => setReturnDate(e.target.value)}
                        className="w-full bg-[#111827] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-100 font-mono-tabular focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="ride-return-time"
                        className="block text-[11px] font-medium text-slate-300"
                      >
                        Hora vuelta
                      </label>
                      <input
                        id="ride-return-time"
                        type="time"
                        value={returnTime}
                        onChange={(e) => setReturnTime(e.target.value)}
                        className="w-full bg-[#111827] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-100 font-mono-tabular focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Optional Linked Event (TRAYECTOS.IDEVENTO) */}
              <div className="space-y-1.5">
                <label htmlFor="ride-event" className="block text-xs font-medium text-slate-300">
                  Evento relacionado (opcional)
                </label>
                <select
                  id="ride-event"
                  value={eventId}
                  onChange={(e) => {
                    const nextEventId = e.target.value;
                    setEventId(nextEventId);
                    setRepeat(initialRule);
                    setFormError('');
                    if (!nextEventId) {
                      setStops(([currentStart]) => [currentStart, TAJAMAR]);
                    } else {
                      const selectedEvt = eventMap.get(nextEventId);
                      const eventDate = selectedEvt?.fechaHora.split('T')[0];
                      if (eventDate) {
                        setDate(eventDate);
                      }
                      if (selectedEvt?.ubicacion) {
                        setStops(([currentStart]) => [
                          currentStart,
                          { label: selectedEvt.ubicacion, point: undefined },
                        ]);
                      }
                    }
                  }}
                  className="w-full bg-[#0B1120] border border-slate-700 rounded-lg px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                >
                  <option value="">Sin evento vinculado (trayecto general)</option>
                  {events.map((evt) => {
                    if (hasEnded(evt.fechaHora, evt.fechaHoraFin, period.now) && String(evt.idEvento) !== eventId) return null;
                    const fechaParts = evt.fechaHora.split('T');
                    const fecha = fechaParts[0] ?? '';
                    const hora = fechaParts[1]?.slice(0, 5) ?? '';
                    return (
                      <option key={evt.idEvento} value={String(evt.idEvento)}>
                        {evt.titulo} ({formatRideDate(fecha)} · {hora})
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Split expenses option (no monetary amount handled by app) */}
              <div className="p-3.5 rounded-lg bg-[#0B1120] border border-slate-800 flex items-start justify-between gap-4">
                <div className="space-y-0.5">
                  <label
                    htmlFor="ride-split"
                    className="text-xs font-medium text-slate-200 cursor-pointer"
                  >
                    Opción de dividir gastos
                  </label>
                  <p className="text-[11px] text-slate-400">
                    Solo informativo: la aplicación no calcula ni gestiona importes económicos.
                  </p>
                </div>
                <input
                  id="ride-split"
                  type="checkbox"
                  checked={splitExpenses}
                  onChange={(e) => setSplitExpenses(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-700 bg-slate-900 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="ride-obs" className="block text-xs font-medium text-slate-300">
                  Observaciones del conductor
                </label>
                <textarea
                  id="ride-obs"
                  rows={3}
                  value={driverObservations}
                  onChange={(e) => setDriverObservations(e.target.value)}
                  placeholder="Ej. No se permite fumar, escucho música rock en el trayecto..."
                  className="w-full bg-[#0B1120] border border-slate-700 rounded-lg px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 resize-none"
                />
                <div className="flex flex-wrap gap-1.5">
                  {OBSERVATION_SUGGESTIONS.map((snippet) => (
                    <button
                      key={snippet}
                      type="button"
                      onClick={() => handleAddSuggestion(snippet)}
                      className="px-2.5 py-1 text-[11px] text-slate-300 bg-[#0B1120] border border-slate-800 hover:border-slate-700 rounded-md transition-colors cursor-pointer"
                    >
                      + {snippet}
                    </button>
                  ))}
                </div>
              </div>

              </div>
              </div>
              {formError && <p role="alert" className="px-5 py-2 text-sm text-rose-300">{formError}</p>}

              <div className="flex items-center justify-end gap-3 px-5 py-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  disabled={isMutating}
                  className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isMutating}
                  className="px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
                >
                  {editingRideId ? 'Guardar cambios' : repeat.enabled ? 'Publicar serie' : 'Publicar trayecto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
