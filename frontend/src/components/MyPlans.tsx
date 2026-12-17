import { formatDateKey, getDateKey, toTimeInput } from '../lib/date-utils';
import { useEffect, useState } from 'react';
import { CalendarDays, CarFront, ChevronRight } from 'lucide-react';
import { eventosList, trayectosList } from '../api/generated/api';

type Kind = 'event' | 'ride';
type Plan = {
  id: number;
  title: string;
  detail: string;
  start: string;
  end?: string | null;
  pending?: boolean;
};

function formatPlanDate(value: string) {
  return `${formatDateKey(getDateKey(value))} · ${toTimeInput(value)}`;
}

async function loadPlans(kind: Kind, enrollment: number, signal: AbortSignal): Promise<Plan[]> {
  if (enrollment <= 0) return [];
  if (kind === 'event') {
    const response = await eventosList(undefined, { signal });
    if (response.status !== 200) throw new Error();
    return response.data
      .filter(event => event.asistentes.some(a => a.idCursosUsuarios === enrollment))
      .map(event => ({
        id: event.idEvento, title: event.titulo, detail: event.ubicacion,
        start: event.fechaHora, end: event.fechaHoraFin,
      }));
  }

  const response = await trayectosList({ mios: true }, { signal });
  if (response.status !== 200) throw new Error();
  return response.data.flatMap(ride => {
    const driver = ride.idConductor === enrollment;
    const state = ride.solicitudes.find(s => s.idPasajero === enrollment)?.estado;
    if (!driver && state !== 'aceptada' && state !== 'pendiente') return [];
    const pending = !driver && state === 'pendiente';
    return [{
      id: ride.idTrayecto,
      title: `${ride.origen} → ${ride.destino}`,
      detail: driver ? 'Conductor' : pending ? 'Pendiente de aprobación' : 'Plaza confirmada',
      start: ride.fechaHora, end: ride.tieneVuelta ? ride.fechaHoraVuelta : null, pending,
    }];
  });
}

function PlanList({ kind, enrollment, open, past, now }: {
  kind: Kind; enrollment: number; open: (id?: number) => void; past: boolean; now: number;
}) {
  const [plans, setPlans] = useState<Plan[]>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const events = kind === 'event';
  const Icon = events ? CalendarDays : CarFront;
  const title = events ? 'Mis eventos' : 'Mis viajes';
  const noun = events ? 'eventos' : 'viajes';

  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    setPlans(undefined);
    loadPlans(kind, enrollment, controller.signal).then(data => {
      if (!controller.signal.aborted) setPlans(data);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [kind, enrollment, attempt]);

  useEffect(() => setExpanded(false), [past]);

  const items = plans?.filter(item => (Date.parse(item.end ?? item.start) < now) === past)
    .sort((a, b) => (Date.parse(a.start) - Date.parse(b.start)) * (past ? -1 : 1));

  return (
    <section aria-label={title} className="min-w-0 rounded-xl border border-slate-700 bg-[#111827] p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <Icon aria-hidden="true" className={events ? 'text-indigo-300' : 'text-teal-300'} />
        <h2 className="text-lg font-bold">{title}</h2>
        {items && <span className="ml-auto rounded-full bg-slate-800 px-3 py-1 text-sm">{items.length}</span>}
      </div>
      {failed ? (
        <p role="alert" className="mt-4 text-sm">
          No se pudieron cargar tus {noun}.{' '}
          <button type="button" className="text-indigo-200 underline" onClick={() => setAttempt(n => n + 1)}>Reintentar</button>
        </p>
      ) : !items ? (
        <p role="status" className="mt-4 text-sm">Cargando {noun}…</p>
      ) : !items.length ? (
        <p className="mt-4 text-sm text-slate-300">No tienes {noun} {past ? 'anteriores' : 'próximos'}.</p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-700">
          {items.slice(0, expanded ? items.length : 3).map(item => (
            <li key={item.id}>
              <button type="button" onClick={() => open(item.id)}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-4 text-left hover:bg-slate-800">
                <span className="min-w-0 space-y-1 [overflow-wrap:anywhere]">
                  <time dateTime={item.start} className="block text-sm font-medium text-slate-300">{formatPlanDate(item.start)}</time>
                  <span className="block font-bold">{item.title}</span>
                  <span className={`block text-sm ${events ? 'text-indigo-200' : item.pending ? 'text-amber-300' : 'text-teal-200'}`}>{item.detail}</span>
                  {!events && item.end && <span className="block text-sm text-slate-300">Vuelta · {formatPlanDate(item.end)}</span>}
                </span>
                <ChevronRight className="ml-auto shrink-0 text-slate-400" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap justify-between gap-3 text-sm font-semibold text-indigo-200">
        <button type="button" className="py-2 hover:underline" onClick={() => open()}>Explorar {noun}</button>
        {items && items.length > 3 && (
          <button type="button" className="py-2 hover:underline" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? 'Ver menos' : `Ver los ${items.length} ${noun}`}
          </button>
        )}
      </div>
    </section>
  );
}

export function MyPlans({ enrollment, openEvent, openRide }: {
  enrollment: number; openEvent: (id?: number) => void; openRide: (id?: number) => void;
}) {
  const [past, setPast] = useState(false);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Fechas de eventos y viajes" className="flex w-fit rounded-xl bg-slate-900 p-1">
        {['Próximos', 'Anteriores'].map((name, index) => (
          <button key={name} type="button" aria-pressed={past === Boolean(index)} onClick={() => setPast(index === 1)}
            className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-300 aria-pressed:bg-indigo-600 aria-pressed:text-white">
            {name}
          </button>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <PlanList kind="event" enrollment={enrollment} open={openEvent} past={past} now={now} />
        <PlanList kind="ride" enrollment={enrollment} open={openRide} past={past} now={now} />
      </div>
    </div>
  );
}
