import { useCallback, useEffect, useState } from "react";
import {
  notificacionesDelete,
  notificacionesList,
  notificacionesMarkAllRead,
  notificacionesMarkRead,
} from "../api/generated/api";
import type { NotificacionDto } from "../api/generated/models";
import { getErrorMessage } from "../lib/api-errors";
import type { MainTab } from "../types/ui";
import { NotificacionCard } from "./NotificacionCard";
import { X } from "lucide-react";

interface NotificacionesPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (tab: MainTab) => void;
  onUnreadCountChange: (count: number) => void;
}

function getNotificationDestination(
  notification: NotificacionDto,
): MainTab | null {
  switch (notification.tipo) {
    case "team_invite":
    case "team_update":
    case "event_update":
      return notification.idEvento != null || notification.idEquipo != null
        ? "eventos"
        : null;
    case "ride_request":
    case "ride_update":
      return notification.idTrayecto != null ? "viajes" : null;
    case "info":
      return null;
  }
}

export function NotificacionesPopover({
  isOpen,
  onClose,
  onNavigate,
  onUnreadCountChange,
}: NotificacionesPopoverProps) {
  const [notifications, setNotifications] = useState<NotificacionDto[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isMutating, setIsMutating] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");

  const loadNotifications = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    setLoadError("");

    try {
      const response = await notificacionesList();
      if (response.status !== 200) {
        throw new Error(
          response.data.detail ??
            response.data.title ??
            "No se pudieron cargar las notificaciones.",
        );
      }

      setNotifications(response.data.items);
      setUnreadCount(response.data.totalNoLeidas);
      onUnreadCountChange(response.data.totalNoLeidas);
    } catch (error) {
      setLoadError(
        getErrorMessage(error, "No se pudieron cargar las notificaciones."),
      );
    } finally {
      setIsLoading(false);
    }
  }, [onUnreadCountChange]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  // Keep the badge current when the user opens the panel again.
  useEffect(() => {
    if (isOpen) {
      void loadNotifications();
    }
  }, [isOpen, loadNotifications]);

  const performAction = async (
    action: () => Promise<void>,
    fallbackMessage: string,
  ): Promise<void> => {
    if (isMutating) return;

    setIsMutating(true);
    setActionError("");
    try {
      await action();
      await loadNotifications();
    } catch (error) {
      setActionError(getErrorMessage(error, fallbackMessage));
    } finally {
      setIsMutating(false);
    }
  };

  const handleMarkRead = (idNotificacion: number): Promise<void> =>
    performAction(async () => {
      const response = await notificacionesMarkRead(idNotificacion);
      if (response.status !== 200) {
        throw new Error("No se pudo marcar la notificación como leída.");
      }
    }, "No se pudo marcar la notificación como leída.");

  const handleMarkAllRead = (): Promise<void> =>
    performAction(async () => {
      const response = await notificacionesMarkAllRead();
      if (response.status !== 200) {
        throw new Error("No se pudieron marcar todas como leídas.");
      }
    }, "No se pudieron marcar todas como leídas.");

  const handleDelete = (idNotificacion: number): Promise<void> =>
    performAction(async () => {
      const response = await notificacionesDelete(idNotificacion);
      if (response.status !== 204) {
        throw new Error("No se pudo eliminar la notificación.");
      }
    }, "No se pudo eliminar la notificación.");

  const handleNavigate = (tab: MainTab): void => {
    onClose();
    onNavigate(tab);
  };

  return (
    <section
      id="notifications-popover"
      aria-label="Notificaciones"
      hidden={!isOpen}
      className={`absolute right-0 z-50 mt-2 max-h-[70vh] w-80 flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#0B1120] shadow-xl sm:w-96 ${
        isOpen ? "flex" : "hidden"
      }`}
    >
      <header className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
        <div>
          <h2 className="font-semibold text-slate-100">Notificaciones</h2>
          <p className="text-xs text-slate-400">
            {unreadCount === 0
              ? "No tienes notificaciones pendientes"
              : `${unreadCount} sin leer`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void handleMarkAllRead()}
              disabled={isMutating}
              className="text-xs text-indigo-300 transition-colors hover:text-indigo-200 disabled:opacity-50"
            >
              Marcar todas como leídas
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar notificaciones"
            className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {loadError && (
        <div role="alert" className="m-4 rounded-lg bg-rose-500/10 p-3 text-sm text-rose-200">
          <p>{loadError}</p>
          <button
            type="button"
            onClick={() => void loadNotifications()}
            className="mt-2 text-xs underline underline-offset-2"
          >
            Reintentar
          </button>
        </div>
      )}

      {actionError && (
        <p role="alert" className="mx-4 mt-3 rounded-lg bg-rose-500/10 p-3 text-sm text-rose-200">
          {actionError}
        </p>
      )}

      {isLoading && (
        <p role="status" className="px-4 py-6 text-center text-sm text-slate-400">
          Cargando notificaciones...
        </p>
      )}

      {!isLoading && !loadError && notifications.length === 0 && (
        <p className="px-4 py-8 text-center text-sm text-slate-400">
          Aquí aparecerán tus notificaciones.
        </p>
      )}

      {notifications.length > 0 && (
        <ul className="space-y-2 overflow-y-auto p-3">
          {notifications.map((notification) => (
            <li key={notification.idNotificacion}>
              <NotificacionCard
                notification={notification}
                destination={getNotificationDestination(notification)}
                isMutating={isMutating}
                onDelete={handleDelete}
                onMarkRead={handleMarkRead}
                onNavigate={handleNavigate}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
