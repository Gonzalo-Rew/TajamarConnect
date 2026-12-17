import { useEffect, useState } from 'react';

const periods = { all: 'Todas las fechas', week: 'Esta semana', month: 'Este mes' };
type Period = keyof typeof periods;
const campusDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function hasEnded(start: string, end: string | null | undefined, now: number) {
  return Date.parse(end || start) <= now;
}

export function usePeriod() {
  const [period, setPeriod] = useState<Period>('all');
  const [hidePast, setHidePast] = useState(true);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  const today = campusDate.format(now);
  const day = Date.parse(today);
  const monday = day - ((new Date(day).getUTCDay() + 6) % 7) * 86400000;
  function includes(start: string, end?: string | null) {
    if (hidePast && hasEnded(start, end, now)) return false;
    if (period === 'all') return true;
    const date = campusDate.format(new Date(start));
    if (period === 'month') return date.slice(0, 7) === today.slice(0, 7);
    const stamp = Date.parse(date);
    return stamp >= monday && stamp < monday + 7 * 86400000;
  }

  return { period, setPeriod, hidePast, setHidePast, includes, now };
}

export function PeriodFilter({ value }: { value: ReturnType<typeof usePeriod> }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-900 p-3 text-sm">
      <div role="group" aria-label="Periodo" className="flex flex-wrap gap-1">
        {(Object.keys(periods) as Period[]).map(key => (
          <button key={key} type="button" aria-pressed={key === value.period}
            onClick={() => value.setPeriod(key)}
            className="rounded-lg px-3 py-2 text-slate-300 hover:bg-slate-700 aria-pressed:bg-indigo-600 aria-pressed:text-white">
            {periods[key]}
          </button>
        ))}
      </div>
      <label className="flex cursor-pointer items-center gap-2 px-2 py-1">
        <input type="checkbox" className="size-4 accent-indigo-500" checked={value.hidePast}
          onChange={event => value.setHidePast(event.target.checked)} />
        Ocultar pasados
      </label>
    </div>
  );
}
