import { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import { ArrowRight, LocateFixed, MapPin, Minus, Plus } from 'lucide-react';
import type { RideTrip } from '../types/viajes';
import type { UsuarioCampusDto } from '../api/generated/models';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Fix default marker icons (leaflet default images don't work with Vite by default)
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

interface ViajesMapProps {
  rides: RideTrip[];
  selectedRideId: string | null;
  onSelectRide: (rideId: string) => void;
  profiles: UsuarioCampusDto[];
}

// Campus node coordinates [lat, lng] - Tajamar campus area (Madrid)
const KNOWN_NODES: Record<string, { lat: number; lng: number; kind: 'campus' | 'transit' | 'residential'; label: string }> = {
  'Tajamar': { lat: 40.4168, lng: -3.7038, kind: 'campus', label: 'Tajamar' },
  'Campus Tech Principal': { lat: 40.4165, lng: -3.7035, kind: 'campus', label: 'Campus Tech Principal' },
  'Campus Tech Sur': { lat: 40.4120, lng: -3.7080, kind: 'campus', label: 'Campus Tech Sur' },
  'Metro Avenida Norte': { lat: 40.4250, lng: -3.6980, kind: 'transit', label: 'Metro Avenida Norte' },
  'Estación Central': { lat: 40.4180, lng: -3.6900, kind: 'transit', label: 'Estación Central' },
  'Plaza España': { lat: 40.4230, lng: -3.7120, kind: 'transit', label: 'Plaza España' },
  'Residencia Universitaria Oeste': { lat: 40.4100, lng: -3.7200, kind: 'residential', label: 'Residencia Universitaria Oeste' },
};

// Default map center (Tajamar area)
const DEFAULT_CENTER: [number, number] = [40.4168, -3.7038];
const DEFAULT_ZOOM = 13;

function hashLocationToCoords(name: string): [number, number] {
  const normalized = name.trim().toLowerCase();
  const known = Object.entries(KNOWN_NODES).find(
    ([label]) =>
      label.toLowerCase() === normalized ||
      normalized.includes(label.toLowerCase()) ||
      label.toLowerCase().includes(normalized)
  );
  if (known) return [known[1].lat, known[1].lng];

  // Fallback: deterministic pseudo-random near campus
  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    hash = (hash * 31 + normalized.charCodeAt(i)) % 10000;
  }
  const latOffset = ((hash % 1000) / 10000) * 0.02 - 0.01; // ±0.01°
  const lngOffset = (((Math.floor(hash / 13) * 37) % 1000) / 10000) * 0.02 - 0.01;
  return [DEFAULT_CENTER[0] + latOffset, DEFAULT_CENTER[1] + lngOffset];
}

function getNodeColor(kind: 'campus' | 'transit' | 'residential', selected?: 'origin' | 'dest'): string {
  if (selected === 'origin') return '#10B981';
  if (selected === 'dest') return '#6366F1';
  switch (kind) {
    case 'campus': return '#818CF8';
    case 'transit': return '#64748B';
    case 'residential': return '#F59E0B';
  }
}

function MapZoomControls({ mapRef }: { mapRef: React.RefObject<L.Map | null> }) {
  const zoomIn = () => mapRef.current?.zoomIn();
  const zoomOut = () => mapRef.current?.zoomOut();
  const resetView = () => mapRef.current?.setView(DEFAULT_CENTER, DEFAULT_ZOOM);

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={zoomOut}
        aria-label="Alejar mapa"
        className="p-1.5 text-slate-300 bg-[#0B1120] border border-slate-800 hover:border-slate-700 rounded-md transition-colors cursor-pointer"
      >
        <Minus className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={resetView}
        aria-label="Restablecer vista del mapa"
        className="px-2.5 py-1 text-[11px] font-mono-tabular text-slate-300 bg-[#0B1120] border border-slate-800 hover:border-slate-700 rounded-md transition-colors inline-flex items-center gap-1 cursor-pointer"
      >
        <LocateFixed className="w-3 h-3 text-slate-400" />
        <span>{mapRef.current ? Math.round(mapRef.current.getZoom() / 18 * 100) : 100}%</span>
      </button>
      <button
        type="button"
        onClick={zoomIn}
        aria-label="Acercar mapa"
        className="p-1.5 text-slate-300 bg-[#0B1120] border border-slate-800 hover:border-slate-700 rounded-md transition-colors cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

function MapLegend() {
  const legendItems = [
    { color: '#818CF8', label: 'Campus Tajamar', icon: '🏫' },
    { color: '#64748B', label: 'Transporte público', icon: '🚇' },
    { color: '#F59E0B', label: 'Residencias', icon: '🏠' },
    { color: '#10B981', label: 'Origen del viaje', icon: '🟢' },
    { color: '#6366F1', label: 'Destino del viaje', icon: '🔵' },
  ];

  return (
    <div className="absolute bottom-16 left-4 bg-[#111827]/95 border border-slate-800 rounded-lg p-3 text-xs z-10 shadow-lg">
      <div className="flex items-center gap-2 text-slate-200 font-medium mb-2">
        <span className="w-4 h-4 rounded-full bg-indigo-500"></span>
        <span>Leyenda</span>
      </div>
      <div className="space-y-1.5">
        {legendItems.map((item, idx) => (
          <div key={idx} className="flex items-center gap-2 text-slate-300">
            <span
              className="w-3 h-3 rounded-full border border-slate-700 flex-shrink-0"
              style={{ backgroundColor: item.color }}
            />
            <span>{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Generate curved path points for a more organic look
function getCurvedPath(start: [number, number], end: [number, number], curveDirection: 1 | -1 = 1): [number, number][] {
  const [lat1, lng1] = start;
  const [lat2, lng2] = end;

  // Calculate midpoint
  const midLat = (lat1 + lat2) / 2;
  const midLng = (lng1 + lng2) / 2;

  // Calculate perpendicular offset for curve
  const dx = lng2 - lng1;
  const dy = lat2 - lat1;
  const distance = Math.sqrt(dx * dx + dy * dy);

  if (distance === 0) return [start, end];

  // Offset perpendicular to the line (curveDirection determines which side)
  const offset = Math.min(0.015, distance * 0.3) * curveDirection;
  const perpLat = (-dx / distance) * offset;
  const perpLng = (dy / distance) * offset;

  const controlLat = midLat + perpLat;
  const controlLng = midLng + perpLng;

  // Generate points along the quadratic bezier curve
  const points: [number, number][] = [];
  const steps = 20;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    const lat = mt * mt * lat1 + 2 * mt * t * controlLat + t * t * lat2;
    const lng = mt * mt * lng1 + 2 * mt * t * controlLng + t * t * lng2;
    points.push([lat, lng]);
  }
  return points;
}

function RouteLayer({
  rides,
  selectedRideId,
  onSelectRide,
  profiles,
}: {
  rides: RideTrip[];
  selectedRideId: string | null;
  onSelectRide: (rideId: string) => void;
  profiles: UsuarioCampusDto[];
}) {
  const profileMap = useMemo(() => {
    const map = new Map<string, UsuarioCampusDto>();
    profiles.forEach((p) => map.set(String(p.idUsuario), p));
    return map;
  }, [profiles]);

  const routeItems = useMemo(() => {
    return rides.map((ride, idx) => {
      const start = hashLocationToCoords(ride.origen);
      const end = hashLocationToCoords(ride.destino);
      const acceptedCount = ride.requests.filter((r) => r.estado === 'aceptada').length;
      const seatsLeft = Math.max(0, ride.totalSeats - acceptedCount);
      // Alternate curve direction for visual separation
      const curveDirection = idx % 2 === 0 ? 1 : -1;
      const curvedPath = getCurvedPath(start, end, curveDirection);
      return { ride, start, end, seatsLeft, idx, curvedPath };
    });
  }, [rides]);

  const selectedRoute = routeItems.find((item) => item.ride.id === selectedRideId) ?? routeItems[0] ?? null;

  return (
    <>
      {/* Unselected routes */}
      {routeItems
        .filter((item) => item.ride.id !== selectedRoute?.ride.id)
        .map((item) => (
          <Polyline
            key={item.ride.id}
            positions={item.curvedPath}
            pathOptions={{
              color: '#475569',
              weight: 2.5,
              dashArray: '5, 4',
              opacity: 0.8,
              lineCap: 'round',
              lineJoin: 'round',
            }}
            eventHandlers={{
              click: () => onSelectRide(item.ride.id),
            }}
          >
            <Popup>
              <div className="p-2 text-white text-sm">
                <strong>{item.ride.origen}</strong> → <strong>{item.ride.destino}</strong>
                <br />
                <span className="text-slate-300">Plazas: {item.seatsLeft}/{item.ride.totalSeats}</span>
              </div>
            </Popup>
          </Polyline>
        ))}

      {/* Selected route highlighted */}
      {selectedRoute && (
        <Polyline
          key={`active-${selectedRoute.ride.id}`}
          positions={selectedRoute.curvedPath}
          pathOptions={{
            color: '#818CF8',
            weight: 5,
            opacity: 1,
            lineCap: 'round',
            lineJoin: 'round',
          }}
          eventHandlers={{
            click: () => onSelectRide(selectedRoute.ride.id),
          }}
        >
          <Popup>
            <div className="p-2 text-white text-sm">
              <strong className="text-indigo-300">{selectedRoute.ride.origen}</strong> →{' '}
              <strong className="text-emerald-300">{selectedRoute.ride.destino}</strong>
              <br />
              <span className="text-slate-300">
                Conductor: {profileMap.get(selectedRoute.ride.driverId)?.nombre ?? 'Estudiante'}
              </span>
              <br />
              <span className={selectedRoute.seatsLeft > 0 ? 'text-emerald-300' : 'text-rose-300'}>
                {selectedRoute.seatsLeft} / {selectedRoute.ride.totalSeats} plazas
              </span>
            </div>
          </Popup>
        </Polyline>
      )}

      {/* Origin/Destination markers for selected route */}
      {selectedRoute && (
        <>
          <Marker position={selectedRoute.start} icon={createMarkerIcon('#10B981', 'origin')}>
            <Popup>
              <div className="p-2 text-white text-sm">
                <MapPin className="w-4 h-4 inline text-emerald-400" aria-hidden="true" />
                <strong className="ml-1">Origen</strong>
                <br />
                <span className="text-slate-300">{selectedRoute.ride.origen}</span>
              </div>
            </Popup>
          </Marker>
          <Marker position={selectedRoute.end} icon={createMarkerIcon('#6366F1', 'dest')}>
            <Popup>
              <div className="p-2 text-white text-sm">
                <MapPin className="w-4 h-4 inline text-indigo-400" aria-hidden="true" />
                <strong className="ml-1">Destino</strong>
                <br />
                <span className="text-slate-300">{selectedRoute.ride.destino}</span>
              </div>
            </Popup>
          </Marker>
        </>
      )}
    </>
  );
}

function createMarkerIcon(color: string, type: 'origin' | 'dest'): L.DivIcon {
  return L.divIcon({
    className: `custom-marker custom-marker-${type}`,
    html: `
      <div style="
        width: 20px;
        height: 20px;
        border-radius: 50%;
        background: ${color};
        border: 3px solid #0B1120;
        box-shadow: 0 0 0 2px ${color}, 0 2px 8px rgba(0,0,0,0.4);
        transition: transform 0.2s;
      "></div>
    `,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    popupAnchor: [0, -12],
  });
}

function CampusNodesLayer({ selectedRideId, rides }: { selectedRideId: string | null; rides: RideTrip[] }) {
  const selectedRoute = rides.find((r) => r.id === selectedRideId);

  return (
    <>
      {Object.entries(KNOWN_NODES).map(([key, node]) => {
        const isTajamar = key === 'Tajamar';
        const isSelectedOrigin =
          selectedRoute &&
          (selectedRoute.origen.toLowerCase().includes(key.toLowerCase()) ||
            key.toLowerCase().includes(selectedRoute.origen.toLowerCase()));
        const isSelectedDest =
          selectedRoute &&
          (selectedRoute.destino.toLowerCase().includes(key.toLowerCase()) ||
            key.toLowerCase().includes(selectedRoute.destino.toLowerCase()));

        const color = getNodeColor(node.kind, isSelectedOrigin ? 'origin' : isSelectedDest ? 'dest' : undefined);
        const size = isTajamar ? 20 : isSelectedOrigin || isSelectedDest ? 16 : 12;
        const pulse = isTajamar ? 'animation: pulse 2s infinite;' : '';

        return (
          <Marker
            key={key}
            position={[node.lat, node.lng]}
            icon={L.divIcon({
              className: 'campus-node-marker',
              html: `
                <style>
                  @keyframes pulse {
                    0% { box-shadow: 0 0 0 0 ${color}80; }
                    70% { box-shadow: 0 0 0 8px ${color}00; }
                    100% { box-shadow: 0 0 0 0 ${color}00; }
                  }
                </style>
                <div style="
                  width: ${size}px;
                  height: ${size}px;
                  border-radius: 50%;
                  background: ${color};
                  border: 2px solid #0B1120;
                  box-shadow: 0 0 0 2px ${color};
                  ${pulse}
                "></div>
                <div class="node-label" style="
                  position: absolute;
                  top: ${-24 - (size - 12)}px;
                  left: 50%;
                  transform: translateX(-50%);
                  white-space: nowrap;
                  font-size: 10px;
                  font-weight: ${isTajamar ? '700' : '500'};
                  color: ${isTajamar ? '#F8FAFC' : (isSelectedOrigin || isSelectedDest ? '#F8FAFC' : '#94A3B8')};
                  font-family: 'DM Sans', sans-serif;
                  pointer-events: none;
                  text-shadow: 0 1px 2px rgba(0,0,0,0.5);
                ">${node.label}</div>
              `,
              iconSize: [size, size],
              iconAnchor: [size / 2, size / 2],
              popupAnchor: [0, -size / 2 - 4],
            })}
          >
            <Popup>
              <div className="p-2 text-white text-sm">
                <strong>{node.label}</strong>
                {isTajamar && <span className="ml-2 px-1.5 py-0.5 text-[10px] bg-indigo-600 rounded">Campus Principal</span>}
                <br />
                <span className="text-slate-300 capitalize">{node.kind}</span>
              </div>
            </Popup>
          </Marker>
        );
      })}
    </>
  );
}

function MapHeightObserver({ containerRef, setHeight }: { containerRef: React.RefObject<HTMLDivElement | null>; setHeight: (h: number) => void }) {
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setHeight(entry.contentRect.height);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [containerRef, setHeight]);
  return null;
}

export function ViajesMap({
  rides,
  selectedRideId,
  onSelectRide,
  profiles,
}: ViajesMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapContainerElementRef = useRef<L.Map | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const [mapHeight, setMapHeight] = useState(340);

  useEffect(() => {
    // Access the Leaflet map instance from the MapContainer ref
    if (mapContainerElementRef.current) {
      mapRef.current = mapContainerElementRef.current;
    }
  }, []);

  return (
    <div className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
      {/* Map Header */}
      <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-600/20 flex items-center justify-center">
            <MapPin className="w-4 h-4 text-indigo-400" />
          </div>
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-100 flex items-center gap-2">
              Mapa de rutas
              <span className="px-2 py-0.5 text-[10px] font-medium bg-indigo-600/20 text-indigo-300 rounded-full">
                Tajamar
              </span>
            </h2>
            <p className="text-[11px] text-slate-400">
              Haz clic en un trayecto o punto para inspeccionar su ruta y detalles
            </p>
          </div>
        </div>

        <MapZoomControls mapRef={mapRef} />
      </div>

      {/* Map Container */}
      <div
        ref={mapContainerRef}
        className="relative bg-[#0B1120] overflow-hidden"
        style={{ height: `${mapHeight}px` }}
      >
        <MapContainer
          ref={mapContainerElementRef}
          center={DEFAULT_CENTER}
          zoom={DEFAULT_ZOOM}
          scrollWheelZoom={true}
          zoomControl={false}
          attributionControl={false}
          className="w-full h-full leaflet-container"
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            subdomains={['a', 'b', 'c']}
            maxZoom={19}
            minZoom={10}
          />

          <RouteLayer
            rides={rides}
            selectedRideId={selectedRideId}
            onSelectRide={onSelectRide}
            profiles={profiles}
          />

          <CampusNodesLayer selectedRideId={selectedRideId} rides={rides} />

          {/* Legend overlay */}
          <MapLegend />
        </MapContainer>

        {/* Bottom Route Summary Bar */}
        <div className="absolute bottom-0 left-0 right-0 px-5 py-3 bg-[#111827]/95 border-t border-slate-800">
          {selectedRideId && rides.find((r) => r.id === selectedRideId) ? (() => {
            const route = rides.find((r) => r.id === selectedRideId)!;
            const acceptedCount = route.requests.filter((r) => r.estado === 'aceptada').length;
            const seatsLeft = Math.max(0, route.totalSeats - acceptedCount);
            const driver = profiles.find((p) => String(p.idUsuario) === route.driverId);

            return (
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                  <span className="font-medium text-emerald-300">Origen:</span>
                  <span className="text-slate-100 font-medium truncate">{route.origen}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                  <span className="font-medium text-indigo-300">Destino:</span>
                  <span className="text-slate-100 font-medium truncate">{route.destino}</span>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-slate-400">
                  <span>
                    Conductor:{' '}
                    <strong className="font-medium text-slate-200">
                      {driver?.nombre ?? 'Estudiante'}
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular text-slate-300">
                    {route.time}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-mono-tabular font-medium ${
                      seatsLeft > 0 ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {seatsLeft} / {route.totalSeats} plazas
                  </span>
                </div>
              </div>
            );
          })() : (
            <div className="text-xs text-slate-400">
              No hay trayectos visibles en el filtro actual para trazar en el mapa.
            </div>
          )}
        </div>
      </div>

      <MapHeightObserver containerRef={mapContainerRef} setHeight={setMapHeight} />
    </div>
  );
}