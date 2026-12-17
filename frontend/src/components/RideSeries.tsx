import { Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { trayectosCancelMySolicitud, trayectosCreateSolicitud, trayectosGetById } from '../api/generated/api';
import type { RideTrip } from '../types/viajes';

const workdays = [1, 2, 3, 4, 5];
const allDays = [...workdays, 6, 7];
const names = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const field = 'block w-full min-w-0 rounded-lg border bg-slate-950 p-2 text-sm text-white';
const button = 'rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50';
const formatter = new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeZone: 'UTC' });
const label = (date: string) => formatter.format(new Date(date));
const weekday = (date: string) => new Date(date).getUTCDay() || 7;

export const initialRule = { enabled: false, until: '', days: workdays };
type Rule = typeof initialRule;

export function previewDates(start: string, rule: Rule): string[] {
  const dates: string[] = [];
  if (!rule.enabled || !start || !rule.until) return dates;
  const day = new Date(start);
  const end = new Date(rule.until);
  while (day <= end && dates.length <= 90 && rule.days.length) {
    if (rule.days.includes(day.getUTCDay() || 7)) dates.push(day.toISOString().slice(0, 10));
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return dates;
}

function Weekdays({ days, change }: { days: number[]; change: (days: number[]) => void }) {
  return (
    <fieldset className="space-y-2">
      <legend className="font-semibold">Días de la semana</legend>
      <div className="flex flex-wrap gap-1">
        {names.map((name, i) => {
          const day = i + 1;
          const active = days.includes(day);
          return (
            <button type="button" aria-pressed={active} key={day}
              className={`min-h-10 min-w-10 rounded-lg border px-2 ${active ? 'border-indigo-300 bg-indigo-600 text-white' : 'border-slate-500'}`}
              onClick={() => change(active ? days.filter(d => d !== day) : [...days, day])}>
              {name}{active && <Check size={14} aria-hidden="true" className="ml-1 inline" />}
            </button>
          );
        })}
      </div>
      <button type="button" onClick={() => change(workdays)} className="mr-4 py-1 text-indigo-200 underline">Lunes a viernes</button>
      <button type="button" onClick={() => change(allDays)} className="py-1 text-indigo-200 underline">Todos los días</button>
    </fieldset>
  );
}

export function RepeatFields({ start, rule, change, dates }: {
  start: string; rule: Rule; change: (value: Rule) => void; dates: string[];
}) {
  return (
    <div className="space-y-3 rounded-xl border border-slate-700 bg-slate-900 p-3 text-sm">
      <label className="flex items-center gap-2 font-semibold">
        <input type="checkbox" className="size-5" checked={rule.enabled}
          onChange={event => change({ ...rule, enabled: event.target.checked })} />
        Repetir viaje
      </label>
      {rule.enabled && <>
        <Weekdays days={rule.days} change={days => change({ ...rule, days })} />
        <label className="block">Repetir hasta (inclusive)
          <input required type="date" min={start} value={rule.until} className={field}
            onChange={event => change({ ...rule, until: event.target.value })} />
        </label>
        <p role="status" className="text-indigo-200">
          {!rule.until ? 'Elige una fecha final.' : dates.length > 90 ? 'Máximo 90 salidas. Acorta el intervalo.'
            : dates.length ? `${dates.length} salidas · Hora de Madrid` : 'Sin salidas. Revisa las fechas y los días.'}
        </p>
        {!!dates.length && dates.length <= 90 && <details>
          <summary className="cursor-pointer">Ver fechas</summary>
          <p className="mt-2 max-h-32 overflow-auto text-slate-300">{dates.map(label).join(' · ')}</p>
        </details>}
      </>}
    </div>
  );
}

async function submitDay(ride: RideTrip, withdraw: boolean, user: string) {
  try {
    const response = withdraw ? await trayectosCancelMySolicitud(ride.idTrayecto)
      : await trayectosCreateSolicitud(ride.idTrayecto);
    if (response.status === 204) return 'Retirada';
    if (response.status === 201) return 'Pendiente';
  } catch {
    // A lost response can follow a successful write. Reconcile before offering a retry.
  }
  try {
    const fresh = await trayectosGetById(ride.idTrayecto);
    if (fresh.status === 404) return 'Salida eliminada';
    if (fresh.status === 200) {
      const mine = fresh.data.solicitudes.find(s => String(s.idPasajero) === user);
      if (withdraw && !mine) return 'Retirada';
      if (!withdraw && mine) return mine.estado;
      if (!withdraw && fresh.data.solicitudes.filter(s => s.estado === 'aceptada').length >= fresh.data.plazasTotales)
        return 'Sin plazas';
      return 'Error al tramitar';
    }
  } catch {
    // No reliable confirmation is available.
  }
  return 'Pendiente de comprobación';
}

export function SeriesDialog({ rides, user, close }: {
  rides: RideTrip[]; user: string; close: (changed: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [future] = useState(() => rides.filter(r => Date.parse(r.departure) > Date.now()).sort((a, b) => Date.parse(a.departure) - Date.parse(b.departure)));
  const [from, setFrom] = useState(future[0]?.date ?? '');
  const [until, setUntil] = useState(future.at(-1)?.date ?? '');
  const [days, setDays] = useState(allDays);
  const [skip, setSkip] = useState<string[]>([]);
  const [withdraw, setWithdraw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<Record<string, string>>({});
  const finished = Object.keys(results).length > 0;
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);

  const rows = future.filter(r => r.date >= from && r.date <= until && days.includes(weekday(r.date))).map(ride => {
    const mine = ride.requests.find(s => s.passengerId === user)?.estado;
    const free = ride.totalSeats - ride.requests.filter(s => s.estado === 'aceptada').length;
    const allowed = withdraw ? mine === 'pendiente' || mine === 'aceptada' : !mine && free > 0;
    return { ride, mine, free, allowed, selected: allowed && !skip.includes(ride.id) };
  });
  const selected = rows.filter(row => row.selected);
  const accepted = selected.filter(row => row.mine === 'aceptada').length;
  const failed = selected.filter(row => results[row.ride.id] === 'Error al tramitar');
  const unavailable = Object.values(results).filter(value => value === 'Sin plazas' || value === 'Salida eliminada').length;
  const pending = Object.values(results).filter(value => value === 'Pendiente de comprobación').length;
  const run = async () => {
    if (busy) return;
    setBusy(true);
    try {
      for (const { ride } of finished ? failed : selected) {
        const status = await submitDay(ride, withdraw, user);
        setResults(previous => ({ ...previous, [ride.id]: status }));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog ref={dialog} aria-labelledby="series-title" onCancel={event => {
      event.preventDefault();
      if (!busy) close(finished);
    }} className="m-auto max-h-[90dvh] w-[min(94vw,36rem)] overflow-y-auto rounded-2xl border border-slate-600 bg-slate-900 p-5 text-sm text-slate-100 backdrop:bg-black/70">
      <h2 id="series-title" className="mb-3 text-xl font-bold">Reservas recurrentes</h2>
      <fieldset disabled={busy || finished} className="min-w-0 space-y-3">
        <label className="block">Acción
          <select value={withdraw ? 'withdraw' : 'book'} className={field}
            onChange={e => { setWithdraw(e.target.value === 'withdraw'); setSkip([]); }}>
            <option value="book">Solicitar plazas</option>
            <option value="withdraw">Retirar solicitudes y liberar plazas</option>
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label>Desde<input type="date" className={field} value={from} onChange={e => setFrom(e.target.value)} /></label>
          <label>Hasta<input type="date" className={field} value={until} onChange={e => setUntil(e.target.value)} /></label>
        </div>
        <Weekdays days={days} change={setDays} />
        <div className="max-h-60 overflow-auto rounded-xl border border-slate-700">
          {!rows.length && <p className="p-3">No hay salidas futuras en la selección.</p>}
          {rows.map(({ ride, mine, free, allowed, selected: checked }) => (
            <label key={ride.id} className="flex items-center gap-3 border-b border-slate-700 p-3">
              <input type="checkbox" className="size-5 shrink-0" disabled={!allowed} checked={checked}
                onChange={() => setSkip(checked ? [...skip, ride.id] : skip.filter(id => id !== ride.id))} />
              <span>{label(ride.date)} · {ride.time}
                {ride.returnDate && ride.returnTime && ` · Vuelta ${label(ride.returnDate)} ${ride.returnTime}`}
                <span className="block text-slate-300">{ride.origen} → {ride.destino}</span>
                <strong className="text-indigo-200">{results[ride.id] ?? mine ?? (free > 0 ? `Plazas libres: ${free}` : 'Sin plazas')}</strong>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <p role="status" className="my-4">
        {busy ? `Procesando fechas… ${Object.keys(results).length} de ${selected.length}` :
          finished ? `Fechas procesadas: ${Object.keys(results).length}. Sin disponibilidad: ${unavailable}. Errores: ${failed.length}. Sin verificar: ${pending}. Revisa el resultado de cada día.` :
          withdraw ? `Se retirarán ${selected.length - accepted} solicitudes y se liberarán ${accepted} plazas.` :
          `${selected.length} días seleccionados. El conductor confirma cada fecha por separado.`}
      </p>
      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" className="p-2" disabled={busy} onClick={() => close(finished)}>Cerrar</button>
        {(!finished || failed.length > 0) && <button type="button" className={button} disabled={busy || !selected.length}
          onClick={() => void run()}>{finished ? 'Reintentar fallos' : withdraw ? 'Confirmar retiradas' : `Solicitar ${selected.length} días`}</button>}
      </div>
    </dialog>
  );
}
