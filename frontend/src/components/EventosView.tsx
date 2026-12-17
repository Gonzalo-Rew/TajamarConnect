import { hasEnded, PeriodFilter, usePeriod } from './PeriodFilter';
import { canModerate } from '../lib/moderation';
import { CalendarDays as SectionIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  List,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  categoriasList,
  eventosAttend,
  eventosCancelAttendance,
  eventosCreate,
  eventosDelete,
  eventosGetById,
  eventosList,
  eventosUpdate,
  usuariosList,
} from '../api/generated/api';
import {
  EventoTipo,
  type CategoriaDto,
  type CreateEventoRequestDto,
  type EventoDetalleDto,
  type EventoDto,
  type EventoTipo as EventoTipoValue,
  type UsuarioCampusDto,
} from '../api/generated/models';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../lib/api-errors';
import {
  formatDateKey,
  formatMonthYear,
  getDateKey,
  localDateKey,
  toDateInput,
  toTimeInput,
} from '../lib/date-utils';
import { Avatar } from './Avatar';
import { EquiposHackathon } from './EquiposHackathon';
import { EventoFormModal } from './EventoFormModal';

interface EventosViewProps {
  initialEventId?: number | null;
  initialTeamId?: number | null;
  revision?: number;
  onNavigateToRides: (idEvento?: number) => void;
}

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

const CATEGORY_SWATCH: Record<string, string> = {
  sky: 'bg-sky-400',
  amber: 'bg-amber-400',
  emerald: 'bg-emerald-400',
  teal: 'bg-teal-400',
  rose: 'bg-rose-400',
  violet: 'bg-violet-400',
  indigo: 'bg-indigo-400',
  cyan: 'bg-cyan-400',
};

export function EventosView({ onNavigateToRides, initialEventId, initialTeamId, revision }: EventosViewProps) {
  const { user } = useAuth();
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => localDateKey(today), [today]);

  const [events, setEvents] = useState<EventoDto[]>([]);
  const [categories, setCategories] = useState<CategoriaDto[]>([]);
  const [users, setUsers] = useState<UsuarioCampusDto[]>([]);
  const [detail, setDetail] = useState<EventoDetalleDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');

  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
  const hasInitializedSelectionRef = useRef(false);
  const [typeFilter, setTypeFilter] = useState<'all' | EventoTipoValue>('all');
  const [categoryFilter, setCategoryFilter] = useState<number | 'all'>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventoDetalleDto | null>(null);
  const [detailRefreshKey, setDetailRefreshKey] = useState(0);
  const [teamPromptEvent, setTeamPromptEvent] = useState<EventoDetalleDto | null>(null);
  const teamForm = useRef<{ open: () => void }>(null);
  const [confirmation, setConfirmation] = useState<{
    kind: 'delete' | 'cancel';
    event: EventoDto;
  } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (confirmation) dialog.current?.showModal();
  }, [confirmation]);

  const me = user?.idCursosUsuarios ?? -1;

  const loadData = useCallback(async (): Promise<void> => {
    setLoading(true);
    setLoadError('');
    try {
      const [eventsResponse, categoriesResponse, usersResponse] = await Promise.all([
        eventosList(),
        categoriasList(),
        usuariosList(),
      ]);
      if (eventsResponse.status !== 200) {
        throw new Error(eventsResponse.data.detail ?? eventsResponse.data.title ?? 'Error al listar eventos.');
      }
      if (categoriesResponse.status !== 200) {
        throw new Error('No se pudieron cargar las categorías.');
      }
      if (usersResponse.status !== 200) {
        throw new Error('No se pudieron cargar los compañeros del curso.');
      }

      setEvents(eventsResponse.data);
      setCategories(categoriesResponse.data.filter((categoria) => categoria.activa));
      setUsers(usersResponse.data);
    } catch (error) {
      setLoadError(getErrorMessage(error, 'No se pudo cargar el calendario.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData, revision]);

  useEffect(() => {
    if (events.length === 0) {
      setSelectedEventId(null);
      return;
    }
    const isInitial = !hasInitializedSelectionRef.current;
    const selectedStillExists =
      selectedEventId !== null && events.some((evento) => evento.idEvento === selectedEventId);

    if ((isInitial && selectedEventId === null) || (selectedEventId !== null && !selectedStillExists)) {
      hasInitializedSelectionRef.current = true;
      const first = isInitial && initialEventId
        ? events.find(event => event.idEvento === initialEventId)
        : events[0];
      if (first) {
        setSelectedEventId(first.idEvento);
        setSelectedDate(getDateKey(first.fechaHora));
        setViewYear(Number(getDateKey(first.fechaHora).slice(0, 4)) || today.getFullYear());
        setViewMonth((Number(getDateKey(first.fechaHora).slice(5, 7)) || 1) - 1);
      }
    } else if (isInitial) {
      hasInitializedSelectionRef.current = true;
    }
  }, [events, selectedEventId, today, initialEventId]);

  const located = useRef(false);
  useEffect(() => {
    if (located.current || !initialEventId || loading || loadError) return;
    if (!events.some(event => event.idEvento === initialEventId)) {
      located.current = true;
      setActionError('El evento del aviso ya no está disponible.');
      return;
    }
    if (detail?.idEvento !== initialEventId) return;
    located.current = true;
    const team = initialTeamId ? document.getElementById('team-' + initialTeamId) : null;
    if (initialTeamId && !team) setActionError('El equipo del aviso ya no está disponible.');
    (team ?? document.getElementById('event-detail'))?.focus();
  }, [detail, events, initialEventId, initialTeamId, loading, loadError]);

  useEffect(() => {
    if (selectedEventId === null) {
      setDetail(null);
      return;
    }
    let active = true;
    const loadDetail = async (): Promise<void> => {
      try {
        const response = await eventosGetById(selectedEventId);
        if (active && response.status === 200) setDetail(response.data);
      } catch (error) {
        if (active) setActionError(getErrorMessage(error, 'No se pudo cargar el detalle.'));
      }
    };
    void loadDetail();
    return () => {
      active = false;
    };
  }, [selectedEventId, detailRefreshKey, revision]);

  const filteredEvents = useMemo(() => {
    return events
      .filter((evento) => typeFilter === 'all' || evento.tipo === typeFilter)
      .filter(
        (evento) =>
          categoryFilter === 'all' ||
          evento.categorias.some((categoria) => categoria.idCategoria === categoryFilter),
      )
      .sort((a, b) => a.fechaHora.localeCompare(b.fechaHora));
  }, [events, typeFilter, categoryFilter]);

  const period = usePeriod();
  const listedEvents = filteredEvents.filter(event => period.includes(event.fechaHora, event.fechaHoraFin));

  const eventsByDate = useMemo(() => {
    const map = new Map<string, EventoDto[]>();
    filteredEvents.forEach((evento) => {
      const key = getDateKey(evento.fechaHora);
      const list = map.get(key) ?? [];
      list.push(evento);
      map.set(key, list);
    });
    return map;
  }, [filteredEvents]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    const offset = (firstDay.getDay() + 6) % 7;
    const pad = (value: number): string => String(value).padStart(2, '0');
    const cells: { day: number | null; key: string | null }[] = [];
    for (let index = 0; index < offset; index += 1) cells.push({ day: null, key: null });
    for (let day = 1; day <= totalDays; day += 1) {
      cells.push({ day, key: `${viewYear}-${pad(viewMonth + 1)}-${pad(day)}` });
    }
    while (cells.length % 7 !== 0) cells.push({ day: null, key: null });
    return cells;
  }, [viewYear, viewMonth]);

  const selectedDayEvents = viewMode === 'calendar'
    ? eventsByDate.get(selectedDate) ?? []
    : listedEvents.filter(event => getDateKey(event.fechaHora) === selectedDate);
  const firstListed = listedEvents[0];
  const selectionVisible = listedEvents.some(event => event.idEvento === selectedEventId);
  useEffect(() => {
    if (viewMode !== 'list' || selectionVisible || !firstListed) return;
    setSelectedEventId(firstListed.idEvento);
    setSelectedDate(getDateKey(firstListed.fechaHora));
  }, [viewMode, selectionVisible, firstListed]);
  const activeEvent = (viewMode === 'calendar' || selectionVisible) && detail?.idEvento === selectedEventId ? detail : null;
  const isAdmin = canModerate(user?.role);
  const ended = (event: EventoDto) => hasEnded(event.fechaHora, event.fechaHoraFin, period.now);
  const closed = activeEvent ? ended(activeEvent) : false;
  const canManage = activeEvent !== null && (!closed || isAdmin) && (activeEvent.idOrganizador === me || isAdmin);
  const isAttending =
    activeEvent?.asistentes.some((asistente) => asistente.idCursosUsuarios === me) ?? false;
  const ownsTeamInEvent =
    activeEvent?.equipos.some((equipo) => equipo.idOwner === me) ?? false;
  const attendanceBlocked = isAttending && activeEvent?.tipo === EventoTipo.hackathon && ownsTeamInEvent;

  const changeMonth = (delta: number): void => {
    const date = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(date.getFullYear());
    setViewMonth(date.getMonth());
  };

  const openCreateForm = (date?: string): void => {
    setEditingEvent(null);
    if (date) setSelectedDate(date);
    setFormOpen(true);
  };

  const openEditForm = (): void => {
    if (!activeEvent) return;
    setEditingEvent(activeEvent);
    setFormOpen(true);
  };

  const saveEvent = async (payload: CreateEventoRequestDto): Promise<void> => {
    setActionError('');
    if (editingEvent) {
      const response = await eventosUpdate(editingEvent.idEvento, payload);
      if (response.status !== 200) {
        throw new Error(response.data.detail ?? response.data.title ?? 'No se pudo editar.');
      }
    } else {
      const response = await eventosCreate(payload);
      if (response.status !== 201) {
        throw new Error(response.data.detail ?? response.data.title ?? 'No se pudo crear.');
      }
      const created = response.data;
      // Keep selection valid while the list refreshes, even for the first event.
      setEvents((current) => [...current, created]);
      setDetail(created);
      setSelectedEventId(created.idEvento);
      const date = getDateKey(created.fechaHora);
      setSelectedDate(date);
      setViewYear(Number(date.slice(0, 4)));
      setViewMonth(Number(date.slice(5, 7)) - 1);
      if (typeFilter !== 'all' && typeFilter !== created.tipo) setTypeFilter('all');
      if (!created.categorias.some((category) => category.idCategoria === categoryFilter)) {
        setCategoryFilter('all');
      }
      if (created.tipo === EventoTipo.hackathon) {
        setTeamPromptEvent(created);
      }
    }
    setEditingEvent(null);
    await loadData();
    setDetailRefreshKey((key) => key + 1);
  };

  const deleteEvent = async (evento: EventoDto): Promise<void> => {
    setActionError('');
    try {
      const response = await eventosDelete(evento.idEvento);
      if (response.status !== 204) {
        throw new Error('No se pudo eliminar el evento.');
      }
      setSelectedEventId(null);
      await loadData();
    } catch (error) {
      setActionError(getErrorMessage(error, 'No se pudo eliminar el evento.'));
    }
  };

  const requestAttendance = (event: EventoDto): void => {
    if (event.asistentes.some((person) => person.idCursosUsuarios === me)) {
      setConfirmation({ kind: 'cancel', event });
    } else {
      void toggleAttendance(event);
    }
  };

  const toggleAttendance = async (evento: EventoDto | EventoDetalleDto): Promise<void> => {
    setActionError('');
    const attending = evento.asistentes.some((asistente) => asistente.idCursosUsuarios === me);
    try {
      if (attending) {
        const response = await eventosCancelAttendance(evento.idEvento);
        if (response.status !== 204) {
          throw new Error('No se pudo cancelar la asistencia.');
        }
      } else {
        const response = await eventosAttend(evento.idEvento);
        if (response.status !== 200) {
          throw new Error(response.data.detail ?? response.data.title ?? 'No se pudo inscribir.');
        }
      }
      await loadData();
      setDetailRefreshKey((key) => key + 1);
    } catch (error) {
      setActionError(getErrorMessage(error, 'No se pudo actualizar la asistencia.'));
    }
  };

  const chipColor = (evento: EventoDto): string => {
    if (evento.tipo === EventoTipo.hackathon) return 'bg-indigo-400';
    const first = evento.categorias[0];
    return first ? CATEGORY_SWATCH[first.colorClave] ?? 'bg-cyan-400' : 'bg-cyan-400';
  };

  if (loading && !events.length) {
    return (
      <div className="min-h-[40vh] flex items-center justify-center text-sm text-slate-400">
        Cargando eventos...
      </div>
    );
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 section-heading">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
            <SectionIcon aria-hidden="true" />
            {viewMode === 'calendar' ? 'Calendario de eventos' : 'Listado de eventos'}
          </h1>
          <p className="text-sm text-slate-400">
            Hackathons por equipos y eventos abiertos para ver quién asiste en el campus.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Modo de visualización"
            className="flex items-center gap-1 p-1 bg-[#111827] border border-slate-800 rounded-lg"
          >
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md cursor-pointer ${
                viewMode === 'calendar' ? 'bg-slate-800 text-slate-50' : 'text-slate-400'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" /> Calendario
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md cursor-pointer ${
                viewMode === 'list' ? 'bg-slate-800 text-slate-50' : 'text-slate-400'
              }`}
            >
              <List className="w-3.5 h-3.5" /> Lista
            </button>
          </div>

          <div
            role="group"
            aria-label="Filtrar por tipo"
            className="flex items-center gap-1 p-1 bg-[#111827] border border-slate-800 rounded-lg"
          >
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: EventoTipo.hackathon, label: 'Hackathon' },
                { id: EventoTipo.evento, label: 'Abiertos' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setTypeFilter(tab.id);
                  setCategoryFilter('all');
                }}
                className={`px-3 py-1.5 text-xs rounded-md cursor-pointer ${
                  typeFilter === tab.id ? 'bg-slate-800 text-slate-50' : 'text-slate-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => openCreateForm(selectedDate)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Crear evento
          </button>
        </div>
      </div>

      {typeFilter === EventoTipo.evento && categories.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-400 mr-1">Categorías:</span>
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`px-3 py-1 text-xs rounded-md border cursor-pointer ${
              categoryFilter === 'all'
                ? 'bg-slate-800 border-slate-600 text-slate-50'
                : 'bg-[#111827] border-slate-800 text-slate-400'
            }`}
          >
            Todas
          </button>
          {categories.map((categoria) => (
            <button
              key={categoria.idCategoria}
              type="button"
              onClick={() => setCategoryFilter(categoria.idCategoria)}
              className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs rounded-md border cursor-pointer ${
                categoryFilter === categoria.idCategoria
                  ? 'bg-indigo-500/20 border-indigo-500 text-indigo-100'
                  : 'bg-[#111827] border-slate-800 text-slate-400'
              }`}
            >
              <span className={`w-2 h-2 rounded-[2px] ${CATEGORY_SWATCH[categoria.colorClave] ?? 'bg-slate-400'}`} />
              {categoria.nombre}
            </button>
          ))}
        </div>
      )}

      {viewMode === 'list' && <PeriodFilter value={period} />}

      {(loadError || actionError) && (
        <div className="px-4 py-3 text-xs text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-lg">
          {loadError || actionError}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {viewMode === 'calendar' ? (
          <div className="xl:col-span-8 bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <h2 className="font-display text-lg font-semibold capitalize text-slate-100">
                  {formatMonthYear(viewYear, viewMonth)}
                </h2>
                <span className="text-xs text-slate-500 font-mono-tabular">
                  {filteredEvents.filter((evento) => {
                    const key = getDateKey(evento.fechaHora);
                    return key.slice(0, 4) === String(viewYear) && Number(key.slice(5, 7)) === viewMonth + 1;
                  }).length}{' '}
                  eventos este mes
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setViewYear(today.getFullYear());
                    setViewMonth(today.getMonth());
                    setSelectedDate(todayKey);
                  }}
                  className="px-3 py-1.5 text-xs text-slate-300 bg-[#0B1120] border border-slate-800 rounded-md cursor-pointer"
                >
                  Hoy
                </button>
                <button
                  type="button"
                  onClick={() => changeMonth(-1)}
                  aria-label="Mes anterior"
                  className="p-1.5 text-slate-400 hover:text-slate-100 rounded-md cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => changeMonth(1)}
                  aria-label="Mes siguiente"
                  className="p-1.5 text-slate-400 hover:text-slate-100 rounded-md cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 border-b border-slate-800 bg-[#0B1120]/50">
              {WEEKDAYS.map((day) => (
                <div key={day} className="py-2.5 px-2 text-center text-xs text-slate-400">
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 divide-x divide-y divide-slate-800/80">
              {calendarCells.map((cell, index) => {
                if (!cell.day || !cell.key) {
                  return <div key={`empty-${index}`} className="min-h-[96px] bg-[#0B1120]/30" />;
                }
                const dayEvents = eventsByDate.get(cell.key) ?? [];
                const isSelected = selectedDate === cell.key;
                return (
                  <div
                    key={cell.key}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setSelectedDate(cell.key ?? todayKey);
                      setSelectedEventId(dayEvents[0]?.idEvento ?? null);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        setSelectedDate(cell.key ?? todayKey);
                        setSelectedEventId(dayEvents[0]?.idEvento ?? null);
                      }
                    }}
                    className={`min-h-[96px] sm:min-h-[112px] p-2 flex flex-col gap-1.5 cursor-pointer transition-colors ${
                      isSelected ? 'bg-indigo-500/10 ring-1 ring-inset ring-indigo-500/60' : 'hover:bg-slate-800/35'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`font-mono-tabular text-xs px-1.5 py-0.5 rounded ${
                          cell.key === todayKey
                            ? 'bg-indigo-600 text-white'
                            : isSelected
                              ? 'text-indigo-300'
                              : 'text-slate-400'
                        }`}
                      >
                        {cell.day}
                      </span>
                      {dayEvents.length > 0 && (
                        <span className="text-[10px] font-mono-tabular text-slate-500">
                          {dayEvents.length}
                        </span>
                      )}
                    </div>
                    <div className="space-y-1 flex-1 overflow-hidden">
                      {dayEvents.slice(0, 2).map((evento) => (
                        <button
                          key={evento.idEvento}
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            setSelectedDate(getDateKey(evento.fechaHora));
                            setSelectedEventId(evento.idEvento);
                          }}
                          className={`w-full text-left px-1.5 py-1 rounded text-[11px] truncate flex items-center gap-1.5 cursor-pointer ${
                            selectedEventId === evento.idEvento
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-800/60 text-slate-200 hover:bg-slate-700/60'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-[2px] shrink-0 ${chipColor(evento)}`} />
                          <span className="font-mono-tabular opacity-80 shrink-0">
                            {toTimeInput(evento.fechaHora)}
                          </span>
                          <span className="truncate">{evento.titulo}</span>
                        </button>
                      ))}
                      {dayEvents.length > 2 && (
                        <p className="text-[10px] text-slate-400 px-1">+{dayEvents.length - 2} más</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="px-5 py-3 border-t border-slate-800 flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-[2px] bg-indigo-400" /> Hackathon
              </span>
              {categories.map((categoria) => (
                <span key={categoria.idCategoria} className="inline-flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-[2px] ${CATEGORY_SWATCH[categoria.colorClave] ?? 'bg-slate-400'}`} />
                  {categoria.nombre}
                </span>
              ))}
            </div>
          </div>
        ) : (
          <div className="xl:col-span-8 bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-slate-100">Eventos</h2>
              <span className="text-xs text-slate-500 font-mono-tabular">
                {listedEvents.length} en total
              </span>
            </div>
            {listedEvents.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <CalendarDays className="w-6 h-6 text-slate-500 mx-auto" />
                <p className="text-sm text-slate-200">No hay eventos con estos filtros.</p>
                <button
                  type="button"
                  onClick={() => openCreateForm(selectedDate)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs text-white bg-indigo-600 rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Crear evento
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {listedEvents.map((evento) => {
                  const attending = evento.asistentes.some((a) => a.idCursosUsuarios === me);
                  const canEditRow = isAdmin || (!ended(evento) && evento.idOrganizador === me);
                  return (
                    <div
                      key={evento.idEvento}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setSelectedDate(getDateKey(evento.fechaHora));
                        setSelectedEventId(evento.idEvento);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          setSelectedEventId(evento.idEvento);
                        }
                      }}
                      className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer ${
                        selectedEventId === evento.idEvento ? 'bg-indigo-500/10' : 'hover:bg-slate-800/35'
                      }`}
                    >
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                          <span className={evento.tipo === EventoTipo.hackathon ? 'text-indigo-300' : 'text-cyan-300'}>
                            {evento.tipo === EventoTipo.hackathon ? 'Hackathon' : 'Evento abierto'}
                          </span>
                          <span>·</span>
                          <span className="font-mono-tabular text-slate-200">
                            {formatDateKey(getDateKey(evento.fechaHora))}
                          </span>
                          <span>·</span>
                          <span className="font-mono-tabular">
                            {toTimeInput(evento.fechaHora)}
                            {evento.fechaHoraFin ? ` – ${toTimeInput(evento.fechaHoraFin)}` : ''}
                          </span>
                          <span>·</span>
                          <span className="truncate">{evento.ubicacion}</span>
                        </div>
                        <h3 className="font-display text-base font-bold text-slate-50 truncate">
                          {evento.titulo}
                        </h3>
                        <p className="text-xs text-slate-400 line-clamp-1">{evento.descripcion}</p>
                      </div>
                      <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">
                        <span className="font-mono-tabular text-xs text-slate-300">
                          {evento.asistentes.length} asistentes
                          {evento.tipo === EventoTipo.hackathon && ` · ${evento.equipos.length} equipos`}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {canEditRow && (
                            <>
                              <button
                                type="button"
                                aria-label={`Editar ${evento.titulo}`}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setSelectedEventId(evento.idEvento);
                                  void eventosGetById(evento.idEvento).then((response) => {
                                    if (response.status === 200) {
                                      setEditingEvent(response.data);
                                      setFormOpen(true);
                                    }
                                  });
                                }}
                                className="p-1.5 text-slate-300 border border-slate-800 rounded-md cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Eliminar ${evento.titulo}`}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setConfirmation({ kind: 'delete', event: evento });
                                }}
                                className="p-1.5 text-rose-300 bg-rose-500/10 rounded-md cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          {!ended(evento) && evento.tipo !== EventoTipo.hackathon && (
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                setSelectedEventId(evento.idEvento);
                                requestAttendance(evento);
                              }}
                              className={`px-3 py-1.5 text-xs rounded-md cursor-pointer ${
                                attending ? 'bg-slate-800 text-slate-200' : 'bg-indigo-600 text-white'
                              }`}
                            >
                              {attending ? 'Cancelar asistencia' : 'Apuntarme'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <aside id="event-detail" tabIndex={-1} className="scroll-mt-24 focus:ring-2 focus:ring-indigo-400 xl:col-span-4 bg-[#111827] border border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800">
            <div>
              <p className="text-xs text-slate-400">Fecha seleccionada</p>
              <p className="font-display text-sm font-semibold text-slate-100 capitalize">
                {formatDateKey(selectedDate)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => openCreateForm(selectedDate)}
              className="text-xs text-indigo-300 cursor-pointer"
            >
              + Nuevo aquí
            </button>
          </div>

          {selectedDayEvents.length > 1 && (
            <div className="space-y-1.5">
              <p className="text-xs text-slate-400">Eventos de este día</p>
              <div className="space-y-1">
                {selectedDayEvents.map((evento) => (
                  <button
                    key={evento.idEvento}
                    type="button"
                    onClick={() => setSelectedEventId(evento.idEvento)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between gap-2 cursor-pointer ${
                      selectedEventId === evento.idEvento
                        ? 'bg-slate-800 text-slate-50 border border-slate-700'
                        : 'bg-[#0B1120]/60 text-slate-400'
                    }`}
                  >
                    <span className="truncate">{evento.titulo}</span>
                    <span className="font-mono-tabular shrink-0">{toTimeInput(evento.fechaHora)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {selectedDayEvents.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <p className="text-sm font-medium text-slate-300">
                No hay eventos para esta fecha
              </p>
              <p className="text-xs text-slate-500">
                Selecciona otro día en el calendario o crea un nuevo evento aquí.
              </p>
            </div>
          ) : activeEvent ? (
            <div className="space-y-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span className={activeEvent.tipo === EventoTipo.hackathon ? 'text-indigo-300' : 'text-cyan-300'}>
                    {activeEvent.tipo === EventoTipo.hackathon ? 'Hackathon por equipos' : 'Evento abierto'}
                  </span>
                  {activeEvent.categorias.map((categoria) => (
                    <span key={categoria.idCategoria}>· {categoria.nombre}</span>
                  ))}
                </div>
                <h3 className="font-display text-xl font-bold text-slate-50 leading-snug">
                  {activeEvent.tipo === EventoTipo.hackathon && <span className="text-indigo-400">{'⌘ '}</span>}
                  {activeEvent.titulo}
                </h3>
                <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-300">
                  <span className="inline-flex items-center gap-1.5 font-mono-tabular">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    {toTimeInput(activeEvent.fechaHora)}
                    {activeEvent.fechaHoraFin ? ` – ${toTimeInput(activeEvent.fechaHoraFin)}` : ''}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {activeEvent.ubicacion}
                  </span>
                </div>
              </div>

              <p className="text-sm text-slate-300 leading-relaxed">{activeEvent.descripcion}</p>

              <div className="p-3.5 rounded-lg bg-[#0B1120] border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">
                    {activeEvent.tipo === EventoTipo.hackathon
                      ? 'Máx. personas por equipo'
                      : 'Asistentes confirmados'}
                  </span>
                  <span className="font-mono-tabular font-semibold text-slate-100">
                    {activeEvent.tipo === EventoTipo.hackathon
                      ? `${activeEvent.maxPorGrupo ?? '-'} personas`
                      : activeEvent.asistentes.length}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                  <Users className="w-3.5 h-3.5" />
                  <span>Organiza {activeEvent.nombreOrganizador ?? `#${activeEvent.idOrganizador}`}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canManage && (
                  <>
                    <button
                      type="button"
                      onClick={openEditForm}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-slate-800 text-slate-200 rounded-md cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmation({ kind: 'delete', event: activeEvent })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs text-rose-300 bg-rose-500/10 rounded-md cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Eliminar
                    </button>
                  </>
                )}
                {closed && <span className="rounded-lg bg-slate-800 px-3 py-2 text-sm text-slate-200">Evento finalizado</span>}
                {!closed && activeEvent.tipo !== EventoTipo.hackathon && (
                  <button
                    type="button"
                    disabled={attendanceBlocked}
                    onClick={() => requestAttendance(activeEvent)}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-md cursor-pointer disabled:opacity-40 ${
                      isAttending ? 'bg-slate-800 text-slate-200' : 'bg-indigo-600 text-white'
                    }`}
                    title={
                      attendanceBlocked
                        ? 'Eres owner de un equipo: transfiere el liderazgo o elimina el equipo antes de salir.'
                        : undefined
                    }
                  >
                    {!isAttending && <Check className="w-3.5 h-3.5" />}
                    {isAttending ? 'Cancelar mi asistencia' : 'Apuntarme al evento'}
                  </button>
                )}
                {!closed && activeEvent.tipo === EventoTipo.hackathon && (
                  <span className="text-[11px] text-indigo-300">
                    En los hackathons te apuntas creando o uniéndote a un equipo.
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onNavigateToRides(activeEvent.idEvento)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs text-indigo-300 cursor-pointer"
                >
                  Ver viajes del evento <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-300">
                  Asistentes ({activeEvent.asistentes.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {activeEvent.asistentes.slice(0, 12).map((asistente) => (
                    <div
                      key={asistente.idAsistencia}
                      className="flex items-center gap-1.5 text-[11px] text-slate-300 bg-[#0B1120] border border-slate-800 rounded-full pl-1 pr-2 py-1"
                    >
                      <Avatar src={asistente.imagen} name={asistente.nombre} size="sm" />
                      <span className="max-w-[100px] truncate">{asistente.nombre}</span>
                    </div>
                  ))}
                  {activeEvent.asistentes.length === 0 && (
                    <p className="text-[11px] text-slate-500">Todavía no hay inscritos.</p>
                  )}
                </div>
              </div>

              {activeEvent.trayectos.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-slate-300">
                    Trayectos vinculados ({activeEvent.trayectos.length})
                  </p>
                  <div className="space-y-1">
                    {activeEvent.trayectos.slice(0, 5).map((trayecto) => (
                      <div
                        key={trayecto.idTrayecto}
                        className="text-[11px] text-slate-300 bg-[#0B1120] border border-slate-800 rounded-md px-2.5 py-2"
                      >
                        <span className="font-medium">{trayecto.origen}</span>
                        {' → '}
                        <span className="font-medium">{trayecto.destino}</span>
                        <span className="block text-slate-500 font-mono-tabular">
                          {formatDateKey(toDateInput(trayecto.fechaHora))} · {toTimeInput(trayecto.fechaHora)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeEvent.tipo === EventoTipo.hackathon && user && (
                <div className="pt-4 border-t border-slate-800">
                  <EquiposHackathon
                    evento={activeEvent}
                    closed={closed}
                    currentUser={user}
                    usuarios={users}
                    key={activeEvent.idEvento}
                    formRef={teamForm}
                    onChanged={async () => {
                      await loadData();
                      setDetailRefreshKey((key) => key + 1);
                    }}
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="py-10 text-center text-sm text-slate-400">
              Selecciona un día o un evento para ver el detalle.
            </div>
          )}
        </aside>
      </div>

      {formOpen && (!editingEvent || !ended(editingEvent) || isAdmin) && (
        <EventoFormModal
          key={editingEvent?.idEvento ?? `new-${selectedDate}`}
          categories={categories}
          initialEvent={editingEvent}
          defaultDate={selectedDate || todayKey}
          onClose={() => {
            setFormOpen(false);
            setEditingEvent(null);
          }}
          onSubmit={saveEvent}
        />
      )}

      {confirmation && (!ended(confirmation.event) || (isAdmin && confirmation.kind === 'delete')) && (
        <dialog
          ref={dialog}
          aria-labelledby="confirm-event-title"
          aria-describedby="confirm-event-description"
          onClose={() => setConfirmation(null)}
          className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-slate-700 bg-[#111827] p-6 text-slate-100 shadow-2xl backdrop:bg-black/70"
        >
          <h2 id="confirm-event-title" className="font-display text-lg font-semibold">
            {confirmation.kind === 'delete' ? '¿Eliminar evento?' : '¿Cancelar tu asistencia?'}
          </h2>
          <p id="confirm-event-description" className="mt-3 break-words text-sm text-slate-300">
            {confirmation.kind === 'delete'
              ? `Se eliminará «${confirmation.event.titulo}» junto con sus viajes vinculados y las solicitudes de plaza. Esta acción no se puede deshacer.`
              : `Dejarás de figurar en la lista de asistentes de «${confirmation.event.titulo}».`}
          </p>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <button type="button" className="rounded-lg border border-slate-600 px-4 py-2 text-sm hover:bg-slate-800"
              onClick={() => dialog.current?.close()}>
              Volver
            </button>
            <button
              type="button"
              className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-medium text-white hover:bg-rose-600"
              onClick={() => {
                dialog.current?.close();
                setConfirmation(null);
                if (confirmation.kind === 'delete') void deleteEvent(confirmation.event);
                else void toggleAttendance(confirmation.event);
              }}
            >
              {confirmation.kind === 'delete' ? 'Eliminar evento' : 'Cancelar mi asistencia'}
            </button>
          </div>
        </dialog>
      )}

      {teamPromptEvent && !ended(teamPromptEvent) && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="team-prompt-title"
          className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-[#111827] border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <h2 id="team-prompt-title" className="font-display text-lg font-semibold text-slate-50">
                Hackathon publicado
              </h2>
              <button
                type="button"
                onClick={() => setTeamPromptEvent(null)}
                aria-label="Cerrar aviso"
                className="p-1.5 text-slate-400 hover:text-slate-100 rounded-md hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="space-y-1.5">
                <p className="text-sm font-medium text-slate-100">
                  ¿Quieres crear tu grupo de hackathon ahora?
                </p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Acabas de crear <span className="text-slate-200 font-medium">{teamPromptEvent.titulo}</span>.
                  Puedes abrir un equipo como owner ahora e invitar participantes, o formarlo más
                  tarde desde el panel del evento.
                </p>
              </div>

              <div className="p-3 rounded-lg bg-[#0B1120] border border-slate-800 text-xs text-slate-300 font-mono-tabular">
                {formatDateKey(getDateKey(teamPromptEvent.fechaHora))} · {toTimeInput(teamPromptEvent.fechaHora)} ·{' '}
                {teamPromptEvent.ubicacion}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setTeamPromptEvent(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-slate-100 cursor-pointer"
                >
                  Más tarde
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTeamPromptEvent(null);
                    teamForm.current?.open();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5" />
                  Crear equipo ahora
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
