import { useEffect, useState } from 'react';
import { Copy, ExternalLink, GraduationCap, LocateFixed, X } from 'lucide-react';
import { divIcon, latLngBounds } from 'leaflet';
import { MapContainer, Marker, Popup, Tooltip, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { TAJAMAR, coordinates, samePoint, type Stop, type Point } from '../lib/ride-locations';

const address = 'Calle de Pío Felipe, 12, Madrid';
const tiles = import.meta.env.VITE_OSM_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

function icon(text: string, color: string) {
  return divIcon({
    className: 'ride-pin',
    iconSize: [36, 44],
    iconAnchor: [18, 42],
    popupAnchor: [0, -38],
    html: '<div style="background:' + color + '"><span>' + text + '</span></div>',
  });
}

// Solo se usan símbolos constantes en los iconos HTML de Leaflet.
const pins = {
  home: icon('T', '#312e81'), start: icon('A', '#047857'),
  end: icon('B', '#4338ca'), both: icon('A·B', '#4338ca'), draft: icon('?', '#92400e'),
};

function Viewport({ a, b, reset, onPick }: {
  a?: Point; b?: Point; reset: number; onPick?: (point: Point) => void;
}) {
  const map = useMap();
  useMapEvents({
    click(e) {
      const { lat, lng } = e.latlng.wrap();
      onPick?.({ lat, lng });
    },
  });
  const aLat = a?.lat, aLng = a?.lng, bLat = b?.lat, bLng = b?.lng;
  useEffect(() => {
    const fit = () => {
      map.invalidateSize({ pan: false });
      const bounds = latLngBounds([]);
      if (aLat != null && aLng != null) bounds.extend([aLat, aLng]);
      if (bLat != null && bLng != null) bounds.extend([bLat, bLng]);
      if (!bounds.isValid()) bounds.extend(TAJAMAR.point);
      map.fitBounds(bounds, { paddingTopLeft: [54, 60], paddingBottomRight: [54, 38], maxZoom: 16, animate: false });
    };
    const observer = new ResizeObserver(fit);
    observer.observe(map.getContainer());
    fit();
    return () => observer.disconnect();
  }, [map, aLat, aLng, bLat, bLng, reset]);
  return null;
}

export function StopLinks({ value }: { value: Stop }) {
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(''), 2400);
    return () => window.clearTimeout(timer);
  }, [message]);
  const coords = value.point ? coordinates(value.point) : '';
  const label = samePoint(value.point, TAJAMAR.point) ? address : value.label;
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMessage('Copiado');
    } catch { setMessage('No se pudo copiar. Selecciona el texto.'); }
  }
  return <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium">
    {label && <button type="button" className="inline-flex items-center gap-1 hover:underline" onClick={() => void copy(label)}>
      <Copy size={12}/> Dirección
    </button>}
    {coords && <>
      <button type="button" title={coords} className="hover:underline" onClick={() => void copy(coords)}>Coordenadas</button>
      <a target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline"
        href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(coords)}>
        Google Maps <ExternalLink size={12}/>
      </a>
    </>}
    <span role="status">{message}</span>
  </div>;
}

export function StopBadge({ index }: { index: number }) {
  return <span className={`inline-grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold text-white ${index ? 'bg-indigo-600' : 'bg-emerald-700'}`}>
    {index ? 'B' : 'A'}
  </span>;
}

interface Props {
  stops?: [Stop, Stop];
  onClear?: () => void;
  onPick?: (point: Point) => void;
  draft?: Point;
}

export function ViajesMap({ stops, onClear, onPick, draft }: Props) {
  const [reset, setReset] = useState(0);
  const [error, setError] = useState(false);
  const a = stops?.[0].point, b = stops?.[1].point;
  const markers = [
    { point: TAJAMAR.point, value: TAJAMAR, name: 'Instituto Tajamar', pin: pins.home,
      hidden: samePoint(a, TAJAMAR.point) || samePoint(b, TAJAMAR.point) },
    { point: a, value: stops?.[0], name: samePoint(a, b) ? 'Salida y destino' : 'A · Salida',
      pin: samePoint(a, b) ? pins.both : pins.start },
    { point: b, value: stops?.[1], name: 'B · Destino', pin: pins.end, hidden: samePoint(a, b) },
    { point: draft, value: undefined, name: 'Punto por confirmar', pin: pins.draft },
  ];
  return <div className="overflow-hidden rounded-2xl border border-slate-700/80 bg-[#111827]">
    <div className="flex items-center justify-between gap-2 px-4 py-2">
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
          <GraduationCap size={17} className="text-indigo-300"/>
          {onPick ? 'Vista previa' : stops ? 'Trayecto seleccionado' : 'Instituto Tajamar'}
        </h2>
        {!onPick && !stops && <p className="mt-1 text-xs text-slate-400">{address}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button type="button" aria-label="Centrar mapa" title="Centrar mapa" className="rounded-lg border border-slate-700 p-2 text-indigo-200 hover:bg-slate-700"
          onClick={() => setReset(n => n + 1)}><LocateFixed size={16}/></button>
        {stops && onClear && <button type="button" aria-label="Quitar selección" title="Quitar selección"
          className="rounded-lg border border-slate-700 p-2 text-slate-300" onClick={onClear}><X size={16}/></button>}
      </div>
    </div>
    <div className={`isolate ${onPick ? 'h-60 lg:h-[clamp(210px,28vh,310px)]' : 'h-72 md:h-[370px]'}`}>
      <MapContainer center={TAJAMAR.point} zoom={16} scrollWheelZoom={false}
        className={`h-full w-full ${onPick ? 'ride-map-edit' : ''}`}>
        <TileLayer key={reset} url={tiles} maxZoom={19}
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
          eventHandlers={{ tileerror: () => setError(true) }}/>
        <Viewport a={draft ?? a} b={draft ? undefined : b} reset={reset} onPick={onPick}/>
        {markers.map(({ point, value, name, pin, hidden }) => !hidden && point &&
          <Marker key={name} position={point} icon={pin} title={name + (value ? ' · ' + value.label : '')}
            eventHandlers={onPick && samePoint(point, TAJAMAR.point) ? { click: () => onPick(point) } : undefined}>
            {pin === pins.home && !stops && <Tooltip permanent direction="right" offset={[18, -24]}>Instituto Tajamar</Tooltip>}
            <Popup>
              <strong>{name}</strong>
              <div>{samePoint(point, TAJAMAR.point) ? 'Tajamar · ' + address : value?.label}</div>
              <div className="my-1 font-mono text-xs">{coordinates(point)}</div>
              {value && <StopLinks value={value}/>}
            </Popup>
          </Marker>)}
      </MapContainer>
    </div>
    {error && <p role="status" className="p-3 text-xs text-amber-200">No se pudo cargar parte del mapa.{' '}
      <button type="button" className="underline" onClick={() => { setError(false); setReset(n => n + 1); }}>Reintentar</button></p>}
    {!onPick && stops && <div className="grid gap-4 p-4 sm:grid-cols-2">
      {stops.map((value, i) => <div key={i} className="flex min-w-0 gap-3">
        <StopBadge index={i}/>
        <div className="min-w-0 text-indigo-200">
          <div className="text-xs font-medium text-slate-400">{i ? 'Destino' : 'Salida'}</div>
          <div className="my-1 break-words text-sm text-slate-100">{samePoint(value.point, TAJAMAR.point) ? 'Tajamar · ' + address : value.label}</div>
          {!value.point && <p className="text-xs text-amber-300">Ubicación sin confirmar</p>}
          <StopLinks value={value}/>
        </div>
      </div>)}
    </div>}
  </div>;
}
