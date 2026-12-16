import { useState } from 'react';
import type { FormEvent } from 'react';
import { CalendarDays, Clock, MapPin, Save, X } from 'lucide-react';
import type {
  CategoriaDto,
  CreateEventoRequestDto,
  EventoDetalleDto,
  EventoTipo,
} from '../api/generated/models';
import { EventoTipo as Tipos } from '../api/generated/models';
import { combineDateTime, toDateInput, toTimeInput } from '../lib/date-utils';
import { getErrorMessage } from '../lib/api-errors';

interface EventoFormModalProps {
  categories: CategoriaDto[];
  initialEvent: EventoDetalleDto | null;
  defaultDate: string;
  onClose: () => void;
  onSubmit: (payload: CreateEventoRequestDto) => Promise<void>;
}

const CATEGORY_SWATCH: Record<string, string> = {
  indigo: 'bg-indigo-400',
  emerald: 'bg-emerald-400',
  amber: 'bg-amber-400',
  rose: 'bg-rose-400',
  sky: 'bg-sky-400',
  violet: 'bg-violet-400',
  cyan: 'bg-cyan-400',
};

function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function EventoFormModal({
  categories,
  initialEvent,
  defaultDate,
  onClose,
  onSubmit,
}: EventoFormModalProps) {
  const [titulo, setTitulo] = useState(initialEvent?.titulo ?? '');
  const [descripcion, setDescripcion] = useState(initialEvent?.descripcion ?? '');
  const [tipo, setTipo] = useState<EventoTipo>(initialEvent?.tipo ?? Tipos.evento);
  const [fecha, setFecha] = useState(
    initialEvent ? toDateInput(initialEvent.fechaHora) : defaultDate,
  );
  const [hora, setHora] = useState(
    initialEvent ? toTimeInput(initialEvent.fechaHora) : '17:00',
  );
  const [fechaFin, setFechaFin] = useState(
    initialEvent?.fechaHoraFin ? toDateInput(initialEvent.fechaHoraFin) : '',
  );
  const [horaFin, setHoraFin] = useState(
    initialEvent?.fechaHoraFin ? toTimeInput(initialEvent.fechaHoraFin) : '',
  );
  const [ubicacion, setUbicacion] = useState(initialEvent?.ubicacion ?? '');
  const [maxPorGrupo, setMaxPorGrupo] = useState(initialEvent?.maxPorGrupo ?? 4);
  const [categoriaIds, setCategoriaIds] = useState<number[]>(
    initialEvent?.categorias.map((categoria) => categoria.idCategoria) ?? [],
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const toggleCategory = (idCategoria: number): void => {
    setCategoriaIds((ids) =>
      ids.includes(idCategoria)
        ? ids.filter((id) => id !== idCategoria)
        : [...ids, idCategoria],
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setErrorMessage('');

    if (!titulo.trim() || !descripcion.trim() || !ubicacion.trim()) {
      setErrorMessage('Completa título, descripción y ubicación.');
      return;
    }

    const todayStr = getTodayDateString();
    if (!initialEvent && fecha < todayStr) {
      setErrorMessage('No se pueden crear eventos en fechas pasadas.');
      return;
    }

    const fechaHora = combineDateTime(fecha, hora);
    const fechaHoraFin = horaFin ? combineDateTime(fechaFin || fecha, horaFin) : null;
    if (fechaHoraFin && fechaHoraFin <= fechaHora) {
      setErrorMessage('La fecha de finalización debe ser posterior a la de inicio.');
      return;
    }

    if (tipo === Tipos.hackathon && maxPorGrupo < 2) {
      setErrorMessage('Un hackathon necesita un mínimo de 2 personas por grupo.');
      return;
    }

    if (tipo === Tipos.evento && categoriaIds.length === 0) {
      setErrorMessage('Selecciona al menos una categoría para el evento abierto.');
      return;
    }

    const payload: CreateEventoRequestDto = {
      titulo: titulo.trim(),
      descripcion: descripcion.trim(),
      tipo,
      fechaHora,
      fechaHoraFin,
      ubicacion: ubicacion.trim(),
      maxPorGrupo: tipo === Tipos.hackathon ? maxPorGrupo : null,
      categoriaIds: tipo === Tipos.evento ? categoriaIds : null,
    };

    setSubmitting(true);
    try {
      await onSubmit(payload);
      onClose();
    } catch (error) {
      setErrorMessage(getErrorMessage(error, 'No se pudo guardar el evento.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 py-8">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#111827] border border-slate-800 rounded-xl shadow-2xl">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-800">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-50">
              {initialEvent ? 'Editar evento' : 'Crear evento'}
            </h2>
            <p className="text-[11px] text-slate-400">
              Eventos abiertos por categorías o hackathones por equipos.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 text-slate-400 hover:text-slate-100 rounded-md hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(event) => void handleSubmit(event)} className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="evento-titulo" className="text-xs font-medium text-slate-300">
                Título
              </label>
              <input
                id="evento-titulo"
                value={titulo}
                maxLength={150}
                onChange={(event) => setTitulo(event.target.value)}
                className="w-full bg-[#0B1120] border border-slate-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="evento-descripcion" className="text-xs font-medium text-slate-300">
                Descripción
              </label>
              <textarea
                id="evento-descripcion"
                value={descripcion}
                maxLength={1000}
                rows={3}
                onChange={(event) => setDescripcion(event.target.value)}
                className="w-full bg-[#0B1120] border border-slate-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Tipo</span>
              <div className="flex flex-wrap gap-2">
                {[
                  { id: Tipos.evento, label: 'Evento abierto' },
                  { id: Tipos.hackathon, label: 'Hackathon' },
                ].map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setTipo(option.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      tipo === option.id
                        ? 'bg-indigo-600 border-indigo-500 text-white'
                        : 'bg-[#0B1120] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="evento-fecha" className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                <CalendarDays className="w-3.5 h-3.5" /> Fecha
              </label>
              <input
                id="evento-fecha"
                type="date"
                min={!initialEvent ? getTodayDateString() : undefined}
                value={fecha}
                onChange={(event) => setFecha(event.target.value)}
                className="w-full bg-[#0B1120] border border-slate-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="evento-hora" className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                <Clock className="w-3.5 h-3.5" /> Hora de inicio
              </label>
              <input
                id="evento-hora"
                type="time"
                value={hora}
                onChange={(event) => setHora(event.target.value)}
                className="w-full bg-[#0B1120] border border-slate-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="evento-fecha-fin" className="text-xs font-medium text-slate-300">
                Fecha de fin (opcional)
              </label>
              <input
                id="evento-fecha-fin"
                type="date"
                min={!initialEvent ? (fecha || getTodayDateString()) : undefined}
                value={fechaFin}
                onChange={(event) => setFechaFin(event.target.value)}
                className="w-full bg-[#0B1120] border border-slate-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="evento-hora-fin" className="text-xs font-medium text-slate-300">
                Hora de fin (opcional)
              </label>
              <input
                id="evento-hora-fin"
                type="time"
                value={horaFin}
                onChange={(event) => setHoraFin(event.target.value)}
                className="w-full bg-[#0B1120] border border-slate-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="evento-ubicacion" className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                <MapPin className="w-3.5 h-3.5" /> Ubicación
              </label>
              <input
                id="evento-ubicacion"
                value={ubicacion}
                maxLength={150}
                onChange={(event) => setUbicacion(event.target.value)}
                className="w-full bg-[#0B1120] border border-slate-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>

            {tipo === Tipos.hackathon ? (
              <div className="sm:col-span-2 space-y-1.5">
                <label htmlFor="evento-max-grupo" className="text-xs font-medium text-slate-300">
                  Máximo de personas por equipo (mínimo 2)
                </label>
                <input
                  id="evento-max-grupo"
                  type="number"
                  min={2}
                  value={maxPorGrupo}
                  onChange={(event) => setMaxPorGrupo(Number(event.target.value))}
                  className="w-32 bg-[#0B1120] border border-slate-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
            ) : (
              <div className="sm:col-span-2 space-y-2">
                <p className="text-xs font-medium text-slate-300">Categorías</p>
                <div className="flex flex-wrap gap-2">
                  {categories.map((categoria) => (
                    <button
                      key={categoria.idCategoria}
                      type="button"
                      onClick={() => toggleCategory(categoria.idCategoria)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                        categoriaIds.includes(categoria.idCategoria)
                          ? 'bg-indigo-500/20 border-indigo-500 text-indigo-100'
                          : 'bg-[#0B1120] border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-[2px] ${
                          CATEGORY_SWATCH[categoria.colorClave] ?? 'bg-slate-400'
                        }`}
                      />
                      {categoria.nombre}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {errorMessage && (
            <p role="alert" className="text-xs text-rose-400">
              {errorMessage}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 rounded-lg cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-lg cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {submitting ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
