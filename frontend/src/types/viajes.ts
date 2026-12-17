import type { SolicitudTrayectoEstado } from '../api/generated/models/solicitudTrayectoEstado';

/**
 * Tipos UI para la feature Viajes (Trayectos).
 * Adaptados desde campushub-tech/src/types/campus.ts para usar los DTOs reales de Orval.
 */

export type RideRequestStatus = 'pendiente' | 'aceptada' | 'rechazada';

export interface RideRequest {
  id: string; // String(idSolicitud)
  idSolicitud: number;
  passengerId: string; // String(idPasajero) - coincide con idCursosUsuarios del backend
  idUsuarioPasajero?: number | null;
  nombrePasajero: string;
  apellidosPasajero?: string | null;
  emailPasajero?: string | null;
  imagenPasajero?: string | null;
  observacionesPasajero?: string | null;
  estado: RideRequestStatus;
  fechaSolicitud: string; // ISO
  fechaRespuesta?: string | null; // ISO
}

export interface RideTrip {
  idSerie?: string | null;
  departure: string;
  returnAt?: string | null;
  id: string; // String(idTrayecto)
  idTrayecto: number;
  driverId: string; // String(idConductor) - coincide con idCursosUsuarios del backend
  idUsuarioConductor?: number | null;
  nombreConductor: string;
  apellidosConductor?: string | null;
  emailConductor?: string | null;
  imagenConductor?: string | null;
  vehiculoConductor?: string | null;
  eventId?: string | null; // String(idEvento)
  eventTitle?: string | null;
  origen: string;
  destino: string;
  origenLatitud?: number;
  origenLongitud?: number;
  destinoLatitud?: number;
  destinoLongitud?: number;
  date: string; // YYYY-MM-DD (parte fecha de fechaHora)
  time: string; // HH:mm (parte hora de fechaHora)
  hasReturn: boolean;
  returnDate?: string; // YYYY-MM-DD
  returnTime?: string; // HH:mm
  totalSeats: number;
  splitExpenses: boolean;
  driverObservations: string;
  requests: RideRequest[];
}

export type RideFilter = 'all' | 'available' | 'split' | 'roundtrip' | 'mine';

/**
 * Payload para crear/actualizar un trayecto (campos que el usuario proporciona en el formulario)
 */
export interface RidePayload {
  origen: string;
  destino: string;
  origenLatitud?: number;
  origenLongitud?: number;
  destinoLatitud?: number;
  destinoLongitud?: number;
  date: string;
  time: string;
  hasReturn: boolean;
  returnDate?: string;
  returnTime?: string;
  eventId?: string;
  totalSeats: number;
  splitExpenses: boolean;
  driverObservations: string;
}

export const OBSERVATION_SUGGESTIONS = [
  'No se permite fumar',
  'Escucho música rock en el trayecto',
  'Ambiente tranquilo para estudiar',
  'Espacio libre para mochilas',
] as const;

/**
 * Convierte SolicitudTrayectoEstado del backend a RideRequestStatus del UI
 */
export function mapSolicitudEstado(estado: SolicitudTrayectoEstado): RideRequestStatus {
  switch (estado) {
    case 'aceptada':
      return 'aceptada';
    case 'rechazada':
      return 'rechazada';
    case 'pendiente':
    default:
      return 'pendiente';
  }
}

/**
 * Convierte SolicitudDecision del backend a RideRequestStatus del UI
 */
export function mapSolicitudDecision(decision: 'aceptada' | 'rechazada'): RideRequestStatus {
  return decision === 'aceptada' ? 'aceptada' : 'rechazada';
}

/**
 * Extrae fecha YYYY-MM-DD de ISO string (YYYY-MM-DDTHH:mm:ss)
 */
export function extractDate(isoString: string): string {
  return isoString.split('T')[0] ?? isoString;
}

/**
 * Extrae hora HH:mm de ISO string (YYYY-MM-DDTHH:mm:ss)
 */
export function extractTime(isoString: string): string {
  const parts = isoString.split('T');
  if (parts.length < 2 || !parts[1]) return '00:00';
  return parts[1].slice(0, 5);
}

/**
 * Combina fecha YYYY-MM-DD y hora HH:mm en ISO local
 */
export function combineDateTime(date: string, time: string): string {
  return `${date}T${time}:00`;
}