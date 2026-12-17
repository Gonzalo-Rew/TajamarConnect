import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, X } from 'lucide-react';
import {
  bandejaList, equiposRespondRequest, equiposRespondInvitation, notificacionesDelete, notificacionesDeleteAll,
  notificacionesMarkAllRead, notificacionesMarkRead, trayectosGetById, trayectosRespondSolicitud,
} from '../api/generated/api';
import type { BandejaListFiltro, NotificacionDto } from '../api/generated/models';
import { getErrorMessage } from '../lib/api-errors';
import type { MainTab } from '../types/ui';
import { NotificacionCard } from './NotificacionCard';

interface NotificacionesPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (tab: MainTab, item?: NotificacionDto) => void;
  onUnreadCountChange: (count: number) => void;
  onResponded: (tab: MainTab) => void;
}

const filters: Record<BandejaListFiltro, string> = {
  todas: 'Todas', noLeidas: 'Sin leer', pendientes: 'Pendientes',
};
const day = new Intl.DateTimeFormat('es-ES', { dateStyle: 'long' });

function destination(item: NotificacionDto): MainTab | null {
  if (item.tipo === 'ride_request' || item.tipo === 'ride_update') {
    return item.idTrayecto ? 'viajes' : null;
  }
  return item.tipo !== 'info' && item.idEvento ? 'eventos' : null;
}

async function respond(item: NotificacionDto, accept: boolean) {
  const { idEvento, idEquipo, idTrayecto, idNotificacion } = item;
  if (item.tipo === 'team_update' && idEvento && idEquipo) {
    const result = await equiposRespondRequest(idEvento, idEquipo, {
      idNotificacion, decision: accept ? 'accepted' : 'declined',
    });
    if (result.status !== 204) throw new Error(result.data.detail ?? 'No se pudo responder a la solicitud.');
  } else if (item.tipo === 'team_invite' && idEvento && idEquipo) {
    const result = await equiposRespondInvitation(idEvento, idEquipo, {
      idNotificacion, decision: accept ? 'accepted' : 'declined',
    });
    if (result.status !== 200) throw new Error(result.data.detail ?? 'No se pudo responder a la invitación.');
  } else if (item.tipo === 'ride_request' && idTrayecto) {
    const ride = await trayectosGetById(idTrayecto);
    if (ride.status !== 200) throw new Error('El viaje ya no está disponible.');
    const request = ride.data.solicitudes.find(s =>
      s.idPasajero === item.idCursosUsuariosEmisor && s.estado === 'pendiente');
    if (!request) throw new Error('La solicitud ya no está pendiente.');
    const result = await trayectosRespondSolicitud(idTrayecto, request.idSolicitud, {
      idNotificacion, estado: accept ? 'aceptada' : 'rechazada',
    });
    if (result.status !== 200) throw new Error(result.data.detail ?? 'No se pudo responder a la solicitud.');
  } else {
    throw new Error('Este aviso ya no está disponible.');
  }
}

export function NotificacionesPopover({
  isOpen, onClose, onNavigate, onUnreadCountChange, onResponded,
}: NotificacionesPopoverProps) {
  const [items, setItems] = useState<NotificacionDto[]>([]);
  const [total, setTotal] = useState(0);
  const [cursor, setCursor] = useState<number | null>(null);
  const [filter, setFilter] = useState<BandejaListFiltro>('todas');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const sequence = useRef(0);
  const mutating = useRef(false);
  const pages = useRef(1);
  const deleteAllDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (confirmDeleteAll) deleteAllDialog.current?.showModal();
  }, [confirmDeleteAll]);

  const load = useCallback(async (more = false) => {
    const token = ++sequence.current;
    setLoading(true);
    try {
      let before = more ? cursor ?? undefined : undefined;
      const rows: NotificacionDto[] = [];
      const count = more ? 1 : pages.current;
      let unread = 0;
      for (let i = 0; i < count; i++) {
        const result = await bandejaList({ filtro: filter, limite: isOpen ? 20 : 1, antesDe: before });
        if (sequence.current !== token) return;
        if (result.status !== 200) throw new Error('No se pudo cargar la bandeja.');
        rows.push(...result.data.items);
        unread = result.data.totalNoLeidas;
        before = result.data.siguienteAntesDe ?? undefined;
        if (!before) break;
      }
      if (!isOpen) {
        setTotal(unread);
        onUnreadCountChange(unread);
        return;
      }
      if (more) pages.current++;
      setItems(previous => more ? [...previous, ...rows] : rows);
      setCursor(before ?? null);
      setTotal(unread);
      onUnreadCountChange(unread);
      setError('');
    } catch (reason) {
      if (token === sequence.current) setError(getErrorMessage(reason, 'No se pudo cargar la bandeja.'));
    } finally {
      if (token === sequence.current) setLoading(false);
    }
  }, [cursor, filter, isOpen, onUnreadCountChange]);

  const refresh = useRef(load);
  useEffect(() => { refresh.current = load; }, [load]);
  useEffect(() => {
    if (!isOpen) {
      pages.current = 1;
      setMessage('');
      setCursor(null);
      setItems([]);
    }
    if (!mutating.current) void refresh.current();
    const update = () => {
      if (!document.hidden && !mutating.current) void refresh.current();
    };
    // Avoid repeatedly fetching the entire archive while browsing older pages.
    const timer = window.setInterval(() => {
      if (pages.current === 1) update();
      else if (!document.hidden && !mutating.current) {
        const token = sequence.current;
        void bandejaList({ limite: 1 }).then(result => {
          if (token !== sequence.current || result.status !== 200) return;
          setTotal(result.data.totalNoLeidas);
          onUnreadCountChange(result.data.totalNoLeidas);
        }).catch(() => {
          if (token === sequence.current) setError('No se pudo actualizar el contador.');
        });
      }
    }, 30000);
    document.addEventListener('visibilitychange', update);
    return () => {
      sequence.current++;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [isOpen, filter, onUnreadCountChange]);

  async function mutate(action: () => Promise<void>, success: string) {
    if (mutating.current) return;
    mutating.current = true;
    sequence.current++;
    setBusy(true);
    setMessage('');
    try {
      await action();
      setMessage(success);
    } catch (reason) {
      setMessage(getErrorMessage(reason, 'No se pudo completar la acción.'));
    } finally {
      mutating.current = false;
      setBusy(false);
      await refresh.current();
    }
  }

  async function read(id: number) {
    const result = await notificacionesMarkRead(id);
    if (result.status !== 200) throw new Error('No se pudo marcar el aviso como leído.');
  }

  return (
    <section id="notifications-popover" aria-label="Notificaciones" hidden={!isOpen}
      className={`fixed inset-x-3 top-16 z-[60] max-h-[75dvh] flex-col overflow-hidden rounded-xl border border-slate-700 bg-[#0B1120] shadow-2xl md:absolute md:inset-x-auto md:right-0 md:top-full md:mt-2 md:w-96 ${isOpen ? 'flex' : 'hidden'}`}>
      <header className="space-y-3 border-b border-slate-800 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold text-slate-100">
            <Bell className="h-4 w-4 text-indigo-300" /> Notificaciones
          </h2>
          <button type="button" onClick={onClose} aria-label="Cerrar notificaciones" className="p-1 text-slate-300"><X size={18}/></button>
        </div>
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="text-slate-300">{total} sin leer</span>
          <div className="flex flex-wrap items-center justify-end gap-3">
            {total > 0 && <button type="button" className="text-indigo-300" disabled={busy}
              onClick={() => void mutate(async () => {
                if ((await notificacionesMarkAllRead()).status !== 200) throw new Error('No se pudo marcar la bandeja.');
              }, 'Todos los avisos se han marcado como leídos.')}>Marcar todas como leídas</button>}
            <button type="button" className="text-rose-300 disabled:opacity-50" disabled={busy}
              onClick={() => setConfirmDeleteAll(true)}>Borrar todas</button>
          </div>
        </div>
        <div className="flex rounded-lg bg-slate-900 p-1">
          {(Object.keys(filters) as BandejaListFiltro[]).map(key => (
            <button type="button" key={key} aria-pressed={filter === key} disabled={busy}
              onClick={() => {
                if (key === filter) return;
                pages.current = 1;
                setItems([]);
                setCursor(null);
                setMessage('');
                setFilter(key);
              }}
              className={`flex-1 rounded-md py-2 text-xs ${key === filter ? 'bg-indigo-600 text-white' : 'text-slate-300'}`}>
              {filters[key]}
            </button>
          ))}
        </div>
      </header>
      {message && <p role="status" className="px-4 pt-3 text-xs text-indigo-200">{message}</p>}
      {error && <div role="alert" className="p-3 text-sm text-rose-300">{error} <button type="button" className="underline" onClick={() => void load()}>Reintentar</button></div>}
      <div className="min-h-0 overflow-y-auto overscroll-contain p-3" aria-busy={loading}>
        {items.length === 0 && !error && <p className="py-6 text-center text-sm text-slate-400">
          {loading ? 'Cargando notificaciones…' : filter === 'todas' ? 'Todavía no tienes notificaciones.' : 'No hay avisos en este filtro.'}
        </p>}
        {items.map((item, index) => {
          const previous = items[index - 1];
          const date = day.format(new Date(item.fechaCreacion));
          return <div key={item.idNotificacion} className="mb-2">
            {(!previous || date !== day.format(new Date(previous.fechaCreacion))) &&
              <h3 className="px-1 py-2 text-xs font-medium text-slate-400">{date}</h3>}
            <NotificacionCard notification={item} destination={destination(item)} isMutating={busy}
              onDelete={id => mutate(async () => {
                if ((await notificacionesDelete(id)).status !== 204) throw new Error('No se pudo eliminar el aviso.');
              }, 'Aviso eliminado.')}
              onMarkRead={id => mutate(() => read(id), 'Marcada como leída.')}
              onRespond={accept => mutate(async () => {
                await respond(item, accept);
                const tab = destination(item);
                if (tab) onResponded(tab);
              }, accept ? 'Respuesta enviada. Has aceptado.' : 'Respuesta enviada. Has rechazado.')}
              onNavigate={tab => void mutate(async () => {
                if (!item.leida) await read(item.idNotificacion);
                onNavigate(tab, item);
                onClose();
              }, '')}
            />
          </div>;
        })}
        {cursor && <button type="button" className="w-full py-3 text-sm text-indigo-300" disabled={busy || loading}
          onClick={() => void load(true)}>Cargar más</button>}
      </div>
      {confirmDeleteAll && (
        <dialog
          ref={deleteAllDialog}
          aria-labelledby="confirm-delete-all-title"
          aria-describedby="confirm-delete-all-description"
          onClose={() => setConfirmDeleteAll(false)}
          className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-slate-700 bg-[#111827] p-6 text-slate-100 shadow-2xl backdrop:bg-black/70"
        >
          <h2 id="confirm-delete-all-title" className="font-display text-lg font-semibold">
            ¿Borrar todas las notificaciones?
          </h2>
          <p id="confirm-delete-all-description" className="mt-3 text-sm text-slate-300">
            Se conservarán las solicitudes de acceso a equipos pendientes. Se eliminarán los demás avisos. Esta acción no se puede deshacer.
          </p>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <button
              type="button"
              className="rounded-lg border border-slate-600 px-4 py-2 text-sm hover:bg-slate-800"
              onClick={() => deleteAllDialog.current?.close()}
            >
              Volver
            </button>
            <button
              type="button"
              className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-medium text-white hover:bg-rose-600"
              onClick={() => {
                deleteAllDialog.current?.close();
                setConfirmDeleteAll(false);
                void mutate(async () => {
                  if ((await notificacionesDeleteAll()).status !== 204) {
                    throw new Error('No se pudieron borrar las notificaciones.');
                  }
                }, 'Bandeja actualizada.');
              }}
            >
              Borrar todas
            </button>
          </div>
        </dialog>
      )}
    </section>
  );
}
