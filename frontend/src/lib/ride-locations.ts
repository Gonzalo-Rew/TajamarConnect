import type { RideTrip } from '../types/viajes';

export interface Point {
  lat: number;
  lng: number;
}

export interface Stop {
  label: string;
  point?: Point;
}

export const TAJAMAR: Stop & { point: Point } = {
  label: 'Tajamar',
  point: { lat: 40.396916, lng: -3.649841 },
};

export function coordinates(point: Point) {
  return point.lat.toFixed(6) + ', ' + point.lng.toFixed(6);
}

export function samePoint(a?: Point, b?: Point) {
  return !!a && !!b && coordinates(a) === coordinates(b);
}

export function stop(label: string, lat?: number | null, lng?: number | null): Stop {
  if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng) ||
      Math.abs(lat) > 90 || Math.abs(lng) > 180) return { label };
  const point = { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
  return samePoint(point, TAJAMAR.point) ? TAJAMAR : { label: label.trim() || coordinates(point), point };
}

export function stopsFor(ride: RideTrip): [Stop, Stop] {
  return [
    stop(ride.origen, ride.origenLatitud, ride.origenLongitud),
    stop(ride.destino, ride.destinoLatitud, ride.destinoLongitud),
  ];
}

export function parseCoordinates(text: string): Point | undefined {
  const match = /^\s*([+-]?\d+(?:\.\d+)?)\s*[,;]\s*([+-]?\d+(?:\.\d+)?)\s*$/.exec(text);
  return match ? stop('', Number(match[1]), Number(match[2])).point : undefined;
}
