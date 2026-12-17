import { CalendarCheck as SectionIcon } from 'lucide-react';
import { MyPlans } from './MyPlans';
import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Calendar, Car, Loader2, RefreshCw, User } from 'lucide-react';
import { actividadList } from '../api/generated/api';
import type { ActividadCategoria, HistorialActividadDto } from '../api/generated/models';

interface ActividadViewProps {
  enrollment: number;
  onNavigateToEvents: (id?: number) => void;
  onNavigateToRides: (id?: number) => void;
}

type CategoryFilter = 'all' | ActividadCategoria;

const TONE_STYLES: Record<string, string> = {
  neutral: 'text-slate-300',
  success: 'text-emerald-300',
  warning: 'text-amber-300',
  danger: 'text-rose-300',
};

const FILTER_TABS: ReadonlyArray<{ id: CategoryFilter; label: string }> = [
  { id: 'all', label: 'Toda' },
  { id: 'event', label: 'Eventos' },
  { id: 'ride', label: 'Viajes' },
  { id: 'profile', label: 'Perfil' },
];

function formatFechaRegistro(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return new Intl.DateTimeFormat('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}

function getCategoryIcon(category: ActividadCategoria) {
  if (category === 'event') {
    return <Calendar className="w-4 h-4 text-indigo-400 shrink-0" />;
  }
  if (category === 'ride') {
    return <Car className="w-4 h-4 text-indigo-400 shrink-0" />;
  }
  return <User className="w-4 h-4 text-indigo-400 shrink-0" />;
}

export function ActividadView({
  enrollment,
  onNavigateToEvents,
  onNavigateToRides,
}: ActividadViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [activities, setActivities] = useState<HistorialActividadDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadActivities = useCallback(async (filter: CategoryFilter) => {
    setLoading(true);
    setError(null);
    try {
      const response = await actividadList(
        filter === 'all' ? undefined : { categoria: filter },
      );
      if (response.status === 200) {
        setActivities(response.data);
      } else {
        setError('No se pudo cargar el historial de actividad.');
      }
    } catch (err: unknown) {
      setError(err instanceof Error && err.message ? err.message : 'Error al cargar la actividad.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadActivities(categoryFilter);
  }, [categoryFilter, loadActivities]);

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 section-heading">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
            <SectionIcon aria-hidden="true" />
            Mi actividad
          </h1>
          <p className="text-sm text-slate-400">
            Consulta tus inscripciones, tus plazas y los viajes que conduces.
          </p>
        </div>

      </div>

      <MyPlans enrollment={enrollment} openEvent={onNavigateToEvents} openRide={onNavigateToRides} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Historial de actividad</h2>
        <div
          role="group"
          aria-label="Filtrar historial"
          className="flex flex-wrap items-center gap-1 p-1 bg-[#111827] border border-slate-800 rounded-lg w-fit"
        >
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              aria-pressed={categoryFilter === tab.id}
              type="button"
              onClick={() => setCategoryFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                categoryFilter === tab.id
                  ? 'bg-slate-800 text-slate-50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-10 flex items-center justify-center gap-3 text-sm text-slate-300">
          <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
          <span>Cargando actividad...</span>
        </div>
      ) : error ? (
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-8 text-center space-y-4">
          <div className="inline-flex items-center gap-2 text-sm text-rose-300">
            <AlertCircle className="w-4 h-4" />
            <span>{error}</span>
          </div>
          <div>
            <button
              type="button"
              onClick={() => void loadActivities(categoryFilter)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reintentar</span>
            </button>
          </div>
        </div>
      ) : activities.length === 0 ? (
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-10 text-center space-y-4">
          <p className="text-sm font-medium text-slate-200">
            Todavía no hay actividad registrada en esta categoría
          </p>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Apúntate a un hackathon, crea un evento abierto o solicita plaza en un trayecto para ver
            el seguimiento aquí.
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigateToEvents()}
              className="px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors cursor-pointer"
            >
              Explorar Eventos
            </button>
            <button
              type="button"
              onClick={() => onNavigateToRides()}
              className="px-4 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              Ver Trayectos
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-[#111827] border border-slate-800 rounded-xl divide-y divide-slate-800/80">
          {activities.map((entry) => (
            <div
              key={entry.idActividad}
              className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="mt-0.5 p-2 rounded-lg bg-[#0B1120] border border-slate-800 shrink-0">
                  {getCategoryIcon(entry.categoria)}
                </div>
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-medium text-slate-100 leading-snug">
                    {entry.titulo}
                  </p>
                  <p className="text-xs text-slate-400">{entry.detalle}</p>
                </div>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0 pl-11 sm:pl-0">
                <span
                  className={`text-xs font-medium ${TONE_STYLES[entry.tono] ?? 'text-slate-300'}`}
                >
                  {entry.etiquetaEstado}
                </span>
                <span className="text-[11px] font-mono-tabular text-slate-500">
                  {formatFechaRegistro(entry.fechaRegistro)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
