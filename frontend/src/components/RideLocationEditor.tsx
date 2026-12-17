import { useEffect, useRef, useState } from 'react';
import { ArrowDownUp, Check, GraduationCap, MapPin, Search, X } from 'lucide-react';
import { ubicacionesSearch } from '../api/generated/api';
import type { UbicacionDto } from '../api/generated/models';
import { coordinates, parseCoordinates, samePoint, stop, TAJAMAR, type Point, type Stop } from '../lib/ride-locations';
import { StopBadge, StopLinks, ViajesMap } from './ViajesMap';

interface Props {
  stops: [Stop, Stop];
  linked: boolean;
  draft?: Point;
  setDraft: (point?: Point) => void;
  onChange: (stops: [Stop, Stop]) => void;
}

export function RideLocationEditor({ stops, linked, onChange, draft, setDraft }: Props) {
  const [active, setActive] = useState<0 | 1>(0);
  const [results, setResults] = useState<UbicacionDto[]>([]);
  const [draftLabel, setDraftLabel] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const searchRequest = useRef<AbortController | null>(null);
  useEffect(() => () => searchRequest.current?.abort(), []);

  function reset() {
    searchRequest.current?.abort();
    setResults([]);
    setStatus('');
    setDraft(undefined);
    setDraftLabel('');
    setBusy(false);
  }

  function select(index: 0 | 1) {
    if (active !== index) reset();
    setActive(index);
  }

  function update(index: 0 | 1, value: Stop) {
    reset();
    onChange(index === 0 ? [value, stops[1]] : [stops[0], value]);
  }

  async function search(index: 0 | 1) {
    select(index);
    reset();
    const q = stops[index].label.trim();
    const point = parseCoordinates(q);
    if (point) { setDraft(point); return; }
    if (/^[+\d\s.,;-]+$/.test(q)) { setStatus('Coordenadas no válidas. Usa latitud, longitud en grados decimales.'); return; }
    if (q.length < 3) { setStatus('Escribe al menos tres caracteres o pulsa en el mapa.'); return; }
    if (/^(instituto )?tajamar$/i.test(q)) { update(index, TAJAMAR); return; }
    const request = new AbortController();
    searchRequest.current = request;
    setBusy(true);
    try {
      const response = await ubicacionesSearch({ q }, { signal: request.signal });
      if (request.signal.aborted) return;
      if (response.status !== 200) {
        setStatus(response.status === 429 ? 'Espera un momento antes de repetir la búsqueda.' :
          'No se pudo buscar. Reintenta o marca el punto en el mapa.');
      } else if (!response.data.length) {
        setStatus('Sin coincidencias. Añade el municipio o marca un punto en el mapa.');
      } else setResults(response.data);
    } catch {
      if (!request.signal.aborted) setStatus('Buscador no disponible. Puedes elegir un punto en el mapa.');
    } finally { if (!request.signal.aborted) setBusy(false); }
  }

  return <div className="min-w-0 space-y-3">
    <div className="flex items-center justify-between gap-2">
      <h3 className="text-sm font-semibold text-slate-100">Puntos del trayecto</h3>
      <button type="button" className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-indigo-200 hover:bg-slate-800"
        onClick={() => { reset(); onChange([stops[1], stops[0]]); setActive(active === 0 ? 1 : 0); }}>
        <ArrowDownUp size={14}/> Invertir
      </button>
    </div>
    {([0, 1] as const).map(index => {
      const value = stops[index];
      const name = index === 0 ? 'Salida' : 'Destino';
      const id = index === 0 ? 'ride-origin' : 'ride-dest';
      return <div key={id} className={`rounded-xl border bg-[#0B1120] p-3 ${active === index ? 'border-indigo-400' : 'border-slate-700'}`}>
        <div className="flex items-center gap-3">
          <StopBadge index={index}/>
          <div className="min-w-0 flex-1">
            <label htmlFor={id} className="flex items-center gap-1 text-xs font-medium text-slate-300">
              {name}{value.point && <Check size={14} className="text-emerald-400"/>}
            </label>
            <input id={id} maxLength={150} autoComplete="off" value={value.label}
              placeholder="Lugar, dirección o coordenadas" title={value.label}
              onFocus={() => select(index)} onChange={e => update(index, { label: e.target.value })}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void search(index); } }}
              className="w-full truncate bg-transparent py-1 text-sm text-white outline-none placeholder:text-slate-500"/>
          </div>
          {value.label && <button type="button" aria-label={'Borrar ' + name.toLowerCase()} className="p-1 text-slate-400"
            onClick={() => { select(index); update(index, { label: '' }); document.getElementById(id)?.focus(); }}><X size={15}/></button>}
          <button type="button" aria-label={'Buscar ' + name.toLowerCase()} disabled={busy && active === index}
            className="rounded-lg bg-indigo-600 p-2 text-white hover:bg-indigo-500 disabled:opacity-50" onClick={() => void search(index)}>
            <Search size={16}/>
          </button>
        </div>
        {value.point && <div className="mt-1 space-y-1 pl-9 text-indigo-200">
          <p className="break-words text-[11px] text-slate-400">{samePoint(value.point, TAJAMAR.point) ? 'Calle de Pío Felipe, 12, Madrid' : coordinates(value.point)}</p>
          <StopLinks value={value}/>
        </div>}
        {active === index && <>
          <div role="status" className="text-xs text-amber-200">{busy ? 'Buscando lugares…' : status}</div>
          {results.length > 0 && <div className="mt-2 max-h-44 overflow-y-auto border-t border-slate-700">
            {results.map((r, i) => <button key={i} type="button" className="flex w-full items-start gap-2 rounded-lg p-2 text-left text-xs text-slate-200 hover:bg-slate-800"
              onClick={() => update(index, stop(r.etiqueta, r.latitud, r.longitud))}>
              <MapPin size={16} className="shrink-0 text-indigo-300"/>{r.etiqueta}
            </button>)}
          </div>}
        </>}
      </div>;
    })}
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
      <span className="text-slate-300">Pulsa el mapa para fijar {active === 0 ? 'la salida' : 'el destino'}.</span>
      <button type="button" onClick={() => update(active, TAJAMAR)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-2 py-1.5 text-indigo-200">
        <GraduationCap size={15}/> Usar Tajamar
      </button>
    </div>
    {draft && <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-800 p-2 text-xs text-slate-200">
      <input aria-label="Nombre del punto" placeholder="Nombre del punto (opcional)" maxLength={150}
        value={draftLabel} onChange={event => setDraftLabel(event.target.value)}
        className="w-full rounded-md border border-slate-600 bg-slate-900 p-2 text-sm"/>
      <span>{coordinates(draft)}</span>
      <button type="button" onClick={() => {
        update(active, stop(draftLabel, draft.lat, draft.lng));
      }} className="rounded-lg bg-emerald-700 px-3 py-2 text-white">
        Confirmar {active === 0 ? 'salida' : 'destino'}
      </button>
      <button type="button" aria-label="Descartar punto" onClick={reset}><X size={16}/></button>
    </div>}
    <ViajesMap stops={stops} draft={draft} onPick={point => {
      reset();
      if (!stops[active].point) setDraftLabel(stops[active].label);
      setDraft(point);
    }}/>
    <p className="text-xs leading-relaxed text-slate-400">
      {!linked && 'Sin evento, uno de los puntos debe ser Tajamar. '}
      Los puntos se mostrarán en el viaje. Busca lugares públicos sin datos personales.
      {' '}<a className="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
    </p>
  </div>;
}
